import "server-only";
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { escapeLike } from "@/lib/csv";
import { lagosDayKey } from "@/lib/format";
import { isOrderStatus, REVENUE_STATUSES, TO_SHIP_STATUSES, type OrderStatus } from "@/lib/order-status";
import { phoneSearchDigits } from "@/lib/validation";

const LOW_STOCK = 5;
const REV_SQL = sql.raw(`('confirmed','preparing','shipped','delivered')`);

/* ───────────── Dashboard ───────────── */

export async function dashboardStats(days: number) {
  const db = getDb();
  const since = new Date(Date.now() - days * 86_400_000);
  const rev = inArray(s.order.status, [...REVENUE_STATUSES]);
  const [[totals], [toShip], [customers], [newCustomers], daily, best, low] = await Promise.all([
    db
      .select({
        revenue: sql<number>`coalesce(sum(${s.order.totalKobo}) filter (where ${rev}), 0)`.mapWith(Number),
        paidOrders: sql<number>`count(*) filter (where ${rev})`.mapWith(Number),
        allOrders: count(),
      })
      .from(s.order)
      .where(gte(s.order.createdAt, since)),
    db.select({ n: count() }).from(s.order).where(inArray(s.order.status, [...TO_SHIP_STATUSES])),
    db.select({ n: count() }).from(s.user),
    db.select({ n: count() }).from(s.user).where(gte(s.user.createdAt, since)),
    db
      .select({
        day: sql<string>`to_char(${s.order.paidAt} at time zone 'Africa/Lagos', 'YYYY-MM-DD')`,
        revenue: sql<number>`sum(${s.order.totalKobo})`.mapWith(Number),
        orders: count(),
      })
      .from(s.order)
      .where(and(rev, gte(s.order.paidAt, since)))
      .groupBy(sql`1`),
    db
      .select({
        name: s.orderItem.name,
        qty: sql<number>`sum(${s.orderItem.qty})`.mapWith(Number),
        revenue: sql<number>`sum(${s.orderItem.qty} * ${s.orderItem.unitKobo})`.mapWith(Number),
      })
      .from(s.orderItem)
      .innerJoin(s.order, eq(s.order.id, s.orderItem.orderId))
      .where(and(rev, gte(s.order.createdAt, since)))
      .groupBy(s.orderItem.name)
      .orderBy(desc(sql`3`))
      .limit(5),
    db
      .select({ id: s.productVariant.id, productId: s.product.id, product: s.product.name, variant: s.productVariant.name, stock: s.productVariant.stock })
      .from(s.productVariant)
      .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
      .where(and(eq(s.product.status, "active"), eq(s.productVariant.active, true), lte(s.productVariant.stock, LOW_STOCK)))
      .orderBy(s.productVariant.stock)
      .limit(8),
  ]);

  // Daily revenue, zero-filled, bucketed by Lagos calendar day.
  const series: { day: string; revenue: number; orders: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = lagosDayKey(new Date(Date.now() - i * 86_400_000));
    const d = daily.find((x) => x.day === key);
    series.push({ day: key, revenue: d?.revenue ?? 0, orders: d?.orders ?? 0 });
  }
  return {
    revenue: totals.revenue,
    paidOrders: totals.paidOrders,
    allOrders: totals.allOrders,
    // Average order value rounded to whole naira.
    aov: totals.paidOrders ? Math.round(totals.revenue / totals.paidOrders / 100) * 100 : 0,
    toShip: toShip.n,
    customers: customers.n,
    newCustomers: newCustomers.n,
    series,
    best,
    low,
  };
}

export async function sidebarBadges() {
  const db = getDb();
  const [[ship], [reviews]] = await Promise.all([
    db.select({ n: count() }).from(s.order).where(inArray(s.order.status, [...TO_SHIP_STATUSES])),
    db.select({ n: count() }).from(s.review).where(eq(s.review.status, "pending")),
  ]);
  return { toShip: ship.n, reviews: reviews.n };
}

/* ───────────── Orders ───────────── */

export type OrderFilter = { q?: string; status?: string; from?: string; to?: string; page?: number };
export const ORDERS_PAGE_SIZE = 25;

export function orderWhere(f: OrderFilter, withStatus = true): SQL | undefined {
  const parts: (SQL | undefined)[] = [];
  if (withStatus && f.status && isOrderStatus(f.status)) parts.push(eq(s.order.status, f.status));
  if (withStatus && f.status === "to_ship") parts.push(inArray(s.order.status, [...TO_SHIP_STATUSES]));
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) parts.push(sql`${s.order.createdAt} >= (${f.from}::date at time zone 'Africa/Lagos')`);
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) parts.push(sql`${s.order.createdAt} < ((${f.to}::date + 1) at time zone 'Africa/Lagos')`);
  const q = f.q?.trim().slice(0, 80);
  if (q) {
    const like = `%${escapeLike(q)}%`;
    const digits = phoneSearchDigits(q);
    parts.push(
      or(
        ilike(s.order.number, like),
        ilike(s.order.name, like),
        ilike(s.order.email, like),
        // Phone: 0803… matches +234803… (compare local digits only).
        digits.length >= 4 ? sql`regexp_replace(${s.order.phone}, '\\D', '', 'g') like ${`%${digits}%`}` : undefined,
      ),
    );
  }
  const defined = parts.filter(Boolean) as SQL[];
  return defined.length ? and(...defined) : undefined;
}

export async function listOrders(f: OrderFilter) {
  const db = getDb();
  const page = Math.max(1, f.page ?? 1);
  const where = orderWhere(f);
  const [rows, [total], counts] = await Promise.all([
    db.select().from(s.order).where(where).orderBy(desc(s.order.createdAt)).limit(ORDERS_PAGE_SIZE).offset((page - 1) * ORDERS_PAGE_SIZE),
    db.select({ n: count() }).from(s.order).where(where),
    db.select({ status: s.order.status, n: count() }).from(s.order).where(orderWhere(f, false)).groupBy(s.order.status),
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c.n])) as Partial<Record<OrderStatus, number>>;
  return { rows, total: total.n, page, pages: Math.max(1, Math.ceil(total.n / ORDERS_PAGE_SIZE)), byStatus };
}

export async function exportOrders(f: OrderFilter) {
  return getDb().select().from(s.order).where(orderWhere(f)).orderBy(desc(s.order.createdAt)).limit(5000);
}

export async function adminOrder(id: number) {
  const db = getDb();
  const [o] = await db.select().from(s.order).where(eq(s.order.id, id));
  if (!o) return null;
  const [items, events, payments] = await Promise.all([
    db.select().from(s.orderItem).where(eq(s.orderItem.orderId, id)).orderBy(asc(s.orderItem.id)),
    db.select().from(s.orderEvent).where(eq(s.orderEvent.orderId, id)).orderBy(asc(s.orderEvent.createdAt)),
    db.select().from(s.payment).where(eq(s.payment.orderId, id)).orderBy(desc(s.payment.createdAt)),
  ]);
  return { order: o, items, events, payments };
}

/* ───────────── Products ───────────── */

export async function adminProducts(f: { q?: string; status?: string; category?: string }) {
  const db = getDb();
  const parts: SQL[] = [];
  if (f.status && ["draft", "active", "archived"].includes(f.status)) parts.push(eq(s.product.status, f.status));
  if (f.category && /^\d+$/.test(f.category)) parts.push(eq(s.product.categoryId, Number(f.category)));
  if (f.q?.trim()) parts.push(or(ilike(s.product.name, `%${escapeLike(f.q.trim().slice(0, 60))}%`), sql`exists (select 1 from product_variant v where v.product_id = ${s.product.id} and v.sku ilike ${`%${escapeLike(f.q.trim().slice(0, 60))}%`})`)!);
  const products = await db
    .select({
      id: s.product.id,
      name: s.product.name,
      slug: s.product.slug,
      status: s.product.status,
      featured: s.product.featured,
      category: s.category.name,
      image: sql<string | null>`(select url from product_image pi where pi.product_id = ${s.product.id} order by pi.sort, pi.id limit 1)`,
    })
    .from(s.product)
    .leftJoin(s.category, eq(s.category.id, s.product.categoryId))
    .where(parts.length ? and(...parts) : undefined)
    .orderBy(asc(s.product.status), asc(s.product.name));
  const variants = products.length
    ? await db.select().from(s.productVariant).where(inArray(s.productVariant.productId, products.map((p) => p.id))).orderBy(asc(s.productVariant.sort))
    : [];
  return products.map((p) => ({ ...p, variants: variants.filter((v) => v.productId === p.id) }));
}

export async function adminProduct(id: number) {
  const db = getDb();
  const [p] = await db.select().from(s.product).where(eq(s.product.id, id));
  if (!p) return null;
  const [variants, images, concerns] = await Promise.all([
    db.select().from(s.productVariant).where(eq(s.productVariant.productId, id)).orderBy(asc(s.productVariant.sort)),
    db.select().from(s.productImage).where(eq(s.productImage.productId, id)).orderBy(asc(s.productImage.sort), asc(s.productImage.id)),
    db.select({ id: s.productConcern.concernId }).from(s.productConcern).where(eq(s.productConcern.productId, id)),
  ]);
  return { product: p, variants, images, concernIds: concerns.map((c) => c.id) };
}

export async function allVariantsForPicker() {
  return getDb()
    .select({ id: s.productVariant.id, name: s.productVariant.name, sku: s.productVariant.sku, priceKobo: s.productVariant.priceKobo, product: s.product.name, active: s.productVariant.active, status: s.product.status })
    .from(s.productVariant)
    .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .orderBy(asc(s.product.name), asc(s.productVariant.sort));
}

/* ───────────── Customers ───────────── */

export async function listCustomers(q?: string) {
  const like = q?.trim() ? `%${escapeLike(q.trim().slice(0, 80))}%` : null;
  return getDb()
    .select({
      id: s.user.id,
      name: s.user.name,
      email: s.user.email,
      verified: s.user.emailVerified,
      createdAt: s.user.createdAt,
      orders: sql<number>`(select count(*) from "order" o where (o.user_id = "user"."id" or o.email = lower("user"."email")) and o.status in ${REV_SQL})`.mapWith(Number),
      spent: sql<number>`(select coalesce(sum(total_kobo),0) from "order" o where (o.user_id = "user"."id" or o.email = lower("user"."email")) and o.status in ${REV_SQL})`.mapWith(Number),
    })
    .from(s.user)
    .where(like ? or(ilike(s.user.name, like), ilike(s.user.email, like)) : undefined)
    .orderBy(desc(s.user.createdAt))
    .limit(200);
}

export async function customerProfile(id: string) {
  const db = getDb();
  const [u] = await db.select().from(s.user).where(eq(s.user.id, id));
  if (!u) return null;
  const email = u.email.toLowerCase();
  const [orders, addresses, profile, quiz, favs] = await Promise.all([
    db.select().from(s.order).where(or(eq(s.order.userId, id), eq(s.order.email, email))).orderBy(desc(s.order.createdAt)).limit(100),
    db.select().from(s.address).where(eq(s.address.userId, id)),
    db.select().from(s.profile).where(eq(s.profile.userId, id)),
    db.select().from(s.quizResult).where(or(eq(s.quizResult.userId, id), eq(s.quizResult.email, email))).orderBy(desc(s.quizResult.createdAt)).limit(1),
    db.execute<{ name: string; qty: number; times: number }>(sql`
      select i.name, sum(i.qty)::int as qty, count(distinct o.id)::int as times
      from "order" o join order_item i on i.order_id = o.id
      where (o.user_id = ${id} or o.email = ${email}) and o.status in ${REV_SQL}
      group by i.name order by 3 desc, 2 desc limit 6`),
  ]);
  return { user: u, orders, addresses, profile: profile[0] ?? null, quiz: quiz[0] ?? null, favourites: favs.rows };
}

/* ───────────── Abandoned bags ───────────── */

export async function abandonedBags() {
  const rows = await getDb().execute<{
    id: string;
    email: string | null;
    name: string | null;
    phone: string | null;
    last_active_at: Date;
    reminders_sent: number;
    items: number;
    value_kobo: number;
    summary: string;
  }>(sql`
    select c.id, coalesce(c.email, u.email) as email, u.name, p.phone, c.last_active_at, c.reminders_sent,
      sum(ci.qty)::int as items,
      sum(ci.qty * coalesce(v.price_kobo, b.price_kobo))::int as value_kobo,
      string_agg(ci.qty || ' × ' || coalesce(pr.name || ' (' || v.name || ')', b.name), ', ') as summary
    from cart c
    join cart_item ci on ci.cart_id = c.id
    left join product_variant v on v.id = ci.variant_id
    left join product pr on pr.id = v.product_id
    left join bundle b on b.id = ci.bundle_id
    left join "user" u on u.id = c.user_id
    left join profile p on p.user_id = c.user_id
    where c.converted_at is null and c.last_active_at < now() - interval '1 hour'
    group by c.id, u.email, u.name, p.phone
    order by c.last_active_at desc
    limit 200
  `);
  return rows.rows;
}

/* ───────────── Coupons, reviews, subscribers, zones, catalogue lists ───────────── */

export async function couponsWithRevenue() {
  return getDb()
    .select({
      c: s.coupon,
      orders: sql<number>`(select count(*) from "order" o where o.coupon_id = "coupon"."id" and o.status in ${REV_SQL})`.mapWith(Number),
      revenue: sql<number>`(select coalesce(sum(total_kobo),0) from "order" o where o.coupon_id = "coupon"."id" and o.status in ${REV_SQL})`.mapWith(Number),
    })
    .from(s.coupon)
    .where(sql`${s.coupon.source} not in ('referral','personal')`)
    .orderBy(desc(s.coupon.createdAt))
    .limit(300);
}

export async function listSubscribers() {
  return getDb().select().from(s.subscriber).orderBy(desc(s.subscriber.createdAt)).limit(10000);
}

export async function allZones() {
  return getDb().select().from(s.shippingZone).orderBy(asc(s.shippingZone.sort), asc(s.shippingZone.id));
}

export async function allCategories() {
  return getDb().select().from(s.category).orderBy(asc(s.category.sort), asc(s.category.name));
}

export async function allConcerns() {
  return getDb().select().from(s.concern).orderBy(asc(s.concern.sort), asc(s.concern.name));
}

export async function allBundles() {
  const db = getDb();
  const bundles = await db.select().from(s.bundle).orderBy(asc(s.bundle.sort), asc(s.bundle.id));
  const items = bundles.length ? await db.select().from(s.bundleItem).where(inArray(s.bundleItem.bundleId, bundles.map((b) => b.id))) : [];
  return bundles.map((b) => ({ ...b, items: items.filter((i) => i.bundleId === b.id) }));
}

export async function storeSettingsRow() {
  const [row] = await getDb().select().from(s.storeSettings).where(eq(s.storeSettings.id, 1));
  return row ?? null;
}

export async function adminDevices(userId: string) {
  return getDb().select({ id: s.pushSubscription.id, userAgent: s.pushSubscription.userAgent, createdAt: s.pushSubscription.createdAt }).from(s.pushSubscription).where(eq(s.pushSubscription.userId, userId));
}

/* ───────────── Push subscriptions (admin devices only) ───────────── */

export async function savePushSubscription(userId: string, sub: { endpoint: string; p256dh: string; auth: string; userAgent: string | null }) {
  await getDb()
    .insert(s.pushSubscription)
    .values({ userId, ...sub })
    .onConflictDoUpdate({ target: s.pushSubscription.endpoint, set: { userId, p256dh: sub.p256dh, auth: sub.auth, userAgent: sub.userAgent } });
}

export async function deletePushSubscription(userId: string, endpoint: string) {
  await getDb().delete(s.pushSubscription).where(and(eq(s.pushSubscription.endpoint, endpoint), eq(s.pushSubscription.userId, userId)));
}
