import "server-only";
import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { expireStaleOrders, notifyBackInStock } from "@/features/checkout/service";
import { appUrl, emails } from "@/lib/email";

/** Abandoned-bag emails: #1 after 3h idle, #2 a day after #1. Never more than 2. */
export async function sendAbandonedBagEmails() {
  const db = getDb();
  const bags = await db.execute<{ id: string; email: string; reminders_sent: number; items: { name: string; size: string }[] }>(sql`
    select c.id, coalesce(c.email, u.email) as email, c.reminders_sent,
      json_agg(json_build_object('name', coalesce(p.name, b.name), 'size', coalesce(v.name, 'Ritual set'))) as items
    from cart c
    join cart_item ci on ci.cart_id = c.id
    left join product_variant v on v.id = ci.variant_id
    left join product p on p.id = v.product_id
    left join bundle b on b.id = ci.bundle_id
    left join "user" u on u.id = c.user_id
    where c.converted_at is null
      and coalesce(c.email, u.email) is not null
      and c.reminders_sent < 2
      and c.last_active_at < now() - interval '3 hours'
      and c.last_active_at > now() - interval '14 days'
      and (c.reminders_sent = 0 or c.last_reminder_at < now() - interval '24 hours')
      and not exists (select 1 from "order" o where o.email = lower(coalesce(c.email, u.email)) and o.created_at > c.last_active_at and o.status not in ('cancelled','expired'))
    group by c.id, u.email
    limit 100
  `);
  let sent = 0;
  for (const b of bags.rows) {
    // Claim atomically so overlapping runs can't double-send.
    const claimed = await db
      .update(s.cart)
      .set({ remindersSent: sql`${s.cart.remindersSent} + 1`, lastReminderAt: new Date() })
      .where(and(eq(s.cart.id, b.id), eq(s.cart.remindersSent, b.reminders_sent)))
      .returning({ n: s.cart.remindersSent });
    if (!claimed.length) continue;
    await emails.abandonedBag(b.email, b.items.slice(0, 6), claimed[0].n === 1 ? 1 : 2);
    sent++;
  }
  return sent;
}

/** "Running low?" once per (email, product, purchase), after paid date + days of supply, if not re-bought since. */
export async function sendRunningLowReminders() {
  const db = getDb();
  const due = await db.execute<{ email: string; name: string; product_id: number; slug: string; product: string; day: string }>(sql`
    with paid as (
      select o.email, (array_agg(o.name order by o.paid_at desc))[1] as name, oi.product_id, max(o.paid_at) as last_paid
      from "order" o join order_item oi on oi.order_id = o.id
      where o.status in ('confirmed','preparing','shipped','delivered') and o.paid_at is not null and oi.product_id is not null
      group by o.email, oi.product_id
    )
    select pd.email, pd.name, p.id as product_id, p.slug, p.name as product, to_char(pd.last_paid, 'YYYYMMDD') as day
    from paid pd
    join product p on p.id = pd.product_id and p.status = 'active'
    where pd.last_paid + make_interval(days => p.days_supply) <= now()
      and pd.last_paid > now() - interval '365 days'
      and not exists (select 1 from reminder_log r where r.kind = 'running_low' and r.key = pd.email || ':' || p.id || ':' || to_char(pd.last_paid, 'YYYYMMDD'))
    limit 100
  `);
  let sent = 0;
  for (const r of due.rows) {
    const ins = await db.insert(s.reminderLog).values({ kind: "running_low", key: `${r.email}:${r.product_id}:${r.day}` }).onConflictDoNothing().returning();
    if (!ins.length) continue;
    await emails.runningLow(r.email, r.name, r.product, `${appUrl()}/product/${r.slug}`);
    sent++;
  }
  return sent;
}

/** Review prompt 14 days after delivery, once per (email, product), only for products not yet reviewed. */
export async function sendReviewPrompts() {
  const db = getDb();
  const due = await db.execute<{ email: string; name: string; product_id: number; slug: string; product: string }>(sql`
    select distinct on (o.email, p.id) o.email, o.name, p.id as product_id, p.slug, p.name as product
    from "order" o
    join order_item oi on oi.order_id = o.id
    join product p on p.id = oi.product_id and p.status = 'active'
    where o.status = 'delivered'
      and o.status_changed_at < now() - interval '14 days'
      and o.status_changed_at > now() - interval '60 days'
      and not exists (select 1 from review r join "user" u on u.id = r.user_id where r.product_id = p.id and lower(u.email) = o.email)
      and not exists (select 1 from reminder_log l where l.kind = 'review' and l.key = o.email || ':' || p.id)
    limit 100
  `);
  let sent = 0;
  for (const r of due.rows) {
    const ins = await db.insert(s.reminderLog).values({ kind: "review", key: `${r.email}:${r.product_id}` }).onConflictDoNothing().returning();
    if (!ins.length) continue;
    await emails.reviewPrompt(r.email, r.name, r.product, `${appUrl()}/product/${r.slug}#reviews`);
    sent++;
  }
  return sent;
}

/** Back-in-stock sweep (covers stock changes made outside the admin UI). */
export async function sweepStockAlerts() {
  const rows = await getDb()
    .selectDistinct({ variantId: s.stockAlert.variantId })
    .from(s.stockAlert)
    .innerJoin(s.productVariant, eq(s.productVariant.id, s.stockAlert.variantId))
    .where(and(isNull(s.stockAlert.notifiedAt), sql`${s.productVariant.stock} > 0`));
  return notifyBackInStock(rows.map((r) => r.variantId));
}

/** Housekeeping: old rate-limit rows and long-idle guest carts. */
export async function prune() {
  const db = getDb();
  const day = 86_400_000;
  const a = await db.delete(s.throttle).where(lt(s.throttle.windowStart, new Date(Date.now() - 2 * day))).returning({ k: s.throttle.key });
  const b = await db.delete(s.rateLimit).where(lt(s.rateLimit.lastRequest, Date.now() - 2 * day)).returning({ k: s.rateLimit.id });
  const c = await db
    .delete(s.cart)
    .where(and(isNull(s.cart.userId), or(lt(s.cart.lastActiveAt, new Date(Date.now() - 60 * day)), and(inArray(s.cart.remindersSent, [2]), lt(s.cart.lastActiveAt, new Date(Date.now() - 30 * day))))))
    .returning({ id: s.cart.id });
  return a.length + b.length + c.length;
}

export async function runDailyJobs() {
  const expired = await expireStaleOrders();
  const abandoned = await sendAbandonedBagEmails();
  const runningLow = await sendRunningLowReminders();
  const reviews = await sendReviewPrompts();
  const backInStock = await sweepStockAlerts();
  const pruned = await prune();
  return { expired, abandoned, runningLow, reviews, backInStock, pruned };
}
