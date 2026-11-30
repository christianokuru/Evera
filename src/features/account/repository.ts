import "server-only";
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { randomCode } from "@/lib/crypto";
import { PAID_STATUSES } from "@/lib/order-status";

/**
 * Customer data access. Every query is scoped in SQL to the signed-in user:
 * their own orders plus guest orders placed with their verified email.
 */
export function myOrdersWhere(userId: string, email: string) {
  return or(eq(s.order.userId, userId), eq(s.order.email, email.toLowerCase()));
}

export async function listMyOrders(userId: string, email: string, limit = 50) {
  return getDb().select().from(s.order).where(myOrdersWhere(userId, email)).orderBy(desc(s.order.createdAt)).limit(limit);
}

export async function getMyOrder(userId: string, email: string, number: string) {
  const [o] = await getDb()
    .select()
    .from(s.order)
    .where(and(eq(s.order.number, number.toUpperCase()), myOrdersWhere(userId, email)));
  return o ?? null;
}

/** Guest lookup: order number AND email must both match. */
export async function findOrderForGuest(number: string, email: string) {
  const [o] = await getDb()
    .select()
    .from(s.order)
    .where(and(eq(s.order.number, number.toUpperCase()), eq(s.order.email, email.toLowerCase())));
  return o ?? null;
}

export async function orderDetail(orderId: number) {
  const db = getDb();
  const [items, events] = await Promise.all([
    db.select().from(s.orderItem).where(eq(s.orderItem.orderId, orderId)).orderBy(asc(s.orderItem.id)),
    db.select().from(s.orderEvent).where(eq(s.orderEvent.orderId, orderId)).orderBy(asc(s.orderEvent.createdAt)),
  ]);
  return { items, events };
}

/** Active order for the dashboard tracker (paid, not yet delivered). */
export async function activeOrder(userId: string, email: string) {
  const [o] = await getDb()
    .select()
    .from(s.order)
    .where(and(myOrdersWhere(userId, email), inArray(s.order.status, ["confirmed", "preparing", "shipped"])))
    .orderBy(desc(s.order.createdAt))
    .limit(1);
  return o ?? null;
}

/**
 * "Running low?": products from paid orders whose paid date + days of supply has
 * passed and that haven't been bought since. Most overdue first.
 */
export async function runningLow(userId: string, email: string) {
  const rows = await getDb().execute<{
    product_id: number;
    slug: string;
    name: string;
    image: string | null;
    variant_id: number | null;
    variant_name: string | null;
    price_kobo: number | null;
    stock: number | null;
    last_paid: Date;
  }>(sql`
    with mine as (
      select o.id, o.paid_at from "order" o
      where (o.user_id = ${userId} or o.email = ${email.toLowerCase()})
        and o.status in ('confirmed','preparing','shipped','delivered') and o.paid_at is not null
    ),
    bought as (
      select oi.product_id, max(m.paid_at) as last_paid, (array_agg(oi.variant_id order by m.paid_at desc))[1] as variant_id
      from order_item oi join mine m on m.id = oi.order_id
      where oi.product_id is not null
      group by oi.product_id
    )
    select p.id as product_id, p.slug, p.name,
      (select url from product_image pi where pi.product_id = p.id order by pi.sort, pi.id limit 1) as image,
      v.id as variant_id, v.name as variant_name, v.price_kobo, v.stock, b.last_paid
    from bought b
    join product p on p.id = b.product_id and p.status = 'active'
    left join product_variant v on v.id = b.variant_id and v.active
    where b.last_paid + make_interval(days => p.days_supply) <= now()
    order by b.last_paid + make_interval(days => p.days_supply) asc
    limit 6
  `);
  return rows.rows;
}

/** Delivered products the customer hasn't reviewed yet (their orders only). */
export async function reviewPrompts(userId: string, email: string) {
  const rows = await getDb().execute<{ product_id: number; slug: string; name: string; image: string | null }>(sql`
    select distinct on (p.id) p.id as product_id, p.slug, p.name,
      (select url from product_image pi where pi.product_id = p.id order by pi.sort, pi.id limit 1) as image
    from "order" o
    join order_item oi on oi.order_id = o.id
    join product p on p.id = oi.product_id and p.status = 'active'
    where (o.user_id = ${userId} or o.email = ${email.toLowerCase()})
      and o.status = 'delivered'
      and not exists (select 1 from review r where r.product_id = p.id and r.user_id = ${userId})
    order by p.id
    limit 4
  `);
  return rows.rows;
}

/** One referral code per user, e.g. ADA-7KQ2. */
export async function getOrCreateReferralCode(userId: string, name: string) {
  const db = getDb();
  const [existing] = await db.select().from(s.referralCode).where(eq(s.referralCode.userId, userId));
  if (existing) return existing.code;
  const base = (name.replace(/[^A-Za-z]/g, "").slice(0, 5) || "EVERA").toUpperCase();
  for (let i = 0; i < 5; i++) {
    const ins = await db.insert(s.referralCode).values({ userId, code: `${base}-${randomCode(4)}` }).onConflictDoNothing().returning();
    if (ins.length) return ins[0].code;
    const [again] = await db.select().from(s.referralCode).where(eq(s.referralCode.userId, userId));
    if (again) return again.code;
  }
  throw new Error("Could not create referral code");
}

export type WalletCode = { code: string; label: string; detail: string; status: "Ready" | "Used" | "Expired" };

/** Rewards wallet: the welcome code + personal/referral reward codes. */
export async function rewardsWallet(userId: string, email: string): Promise<WalletCode[]> {
  const db = getDb();
  const e = email.toLowerCase();
  const coupons = await db
    .select()
    .from(s.coupon)
    .where(or(eq(s.coupon.ownerEmail, e), and(eq(s.coupon.source, "welcome"), eq(s.coupon.active, true))))
    .orderBy(desc(s.coupon.createdAt));
  if (!coupons.length) return [];
  const used = await db
    .select({ couponId: s.couponRedemption.couponId })
    .from(s.couponRedemption)
    .where(and(eq(s.couponRedemption.email, e), inArray(s.couponRedemption.couponId, coupons.map((c) => c.id))));
  const usedSet = new Set(used.map((u) => u.couponId));
  const [paid] = await db
    .select({ id: s.order.id })
    .from(s.order)
    .where(and(myOrdersWhere(userId, email), inArray(s.order.status, [...PAID_STATUSES])))
    .limit(1);
  const now = Date.now();
  return coupons
    .filter((c) => c.active || usedSet.has(c.id))
    .map((c) => {
      const isWelcome = c.source === "welcome";
      const expired = (!!c.endsAt && +c.endsAt < now) || (c.maxUses !== null && c.usedCount >= c.maxUses && !usedSet.has(c.id));
      const status: WalletCode["status"] = usedSet.has(c.id) || (isWelcome && !!paid) ? "Used" : expired ? "Expired" : "Ready";
      return {
        code: c.code,
        label: isWelcome ? "Welcome gift" : c.source === "referral" ? "Referral reward" : "Personal code",
        detail: c.kind === "percent" ? `${c.value}% off` : `₦${(c.value / 100).toLocaleString("en-NG")} off`,
        status,
      };
    });
}

export async function referralStats(userId: string) {
  return getDb()
    .select({ refereeEmail: s.referralReward.refereeEmail, createdAt: s.referralReward.createdAt, code: s.coupon.code, value: s.coupon.value })
    .from(s.referralReward)
    .leftJoin(s.coupon, eq(s.coupon.id, s.referralReward.rewardCouponId))
    .where(eq(s.referralReward.referrerUserId, userId))
    .orderBy(desc(s.referralReward.createdAt));
}

export async function favouriteIds(userId: string) {
  const favs = await getDb().select({ productId: s.favourite.productId }).from(s.favourite).where(eq(s.favourite.userId, userId)).orderBy(desc(s.favourite.createdAt));
  return favs.map((f) => f.productId);
}

export async function isFavourite(userId: string, productId: number) {
  const [row] = await getDb().select().from(s.favourite).where(and(eq(s.favourite.userId, userId), eq(s.favourite.productId, productId)));
  return !!row;
}

export async function toggleFavourite(userId: string, productId: number) {
  const db = getDb();
  const del = await db.delete(s.favourite).where(and(eq(s.favourite.userId, userId), eq(s.favourite.productId, productId))).returning();
  if (del.length) return false;
  await db.insert(s.favourite).values({ userId, productId }).onConflictDoNothing();
  return true;
}

export async function latestQuiz(userId: string, email: string) {
  const [q] = await getDb()
    .select()
    .from(s.quizResult)
    .where(or(eq(s.quizResult.userId, userId), eq(s.quizResult.email, email.toLowerCase())))
    .orderBy(desc(s.quizResult.createdAt))
    .limit(1);
  return q ?? null;
}

export async function getProfile(userId: string) {
  const [p] = await getDb().select().from(s.profile).where(eq(s.profile.userId, userId));
  return p ?? null;
}

export async function upsertProfile(userId: string, patch: Partial<Pick<typeof s.profile.$inferInsert, "phone" | "marketingOptIn" | "skinType" | "concerns">>) {
  await getDb()
    .insert(s.profile)
    .values({ userId, ...patch })
    .onConflictDoUpdate({ target: s.profile.userId, set: patch });
}

export async function setSubscribed(email: string, on: boolean, source = "account") {
  const db = getDb();
  if (on) await db.insert(s.subscriber).values({ email, source }).onConflictDoNothing();
  else await db.delete(s.subscriber).where(eq(s.subscriber.email, email));
}

/** Items to re-add for "Buy again" (variants + ritual sets still sold). */
export async function buyAgainItems(orderId: number) {
  const items = await getDb().select().from(s.orderItem).where(eq(s.orderItem.orderId, orderId));
  return items
    .filter((i) => i.variantId || i.bundleId)
    .map((i) => (i.variantId ? { variantId: i.variantId, qty: Math.min(i.qty, 10) } : { bundleId: i.bundleId!, qty: Math.min(i.qty, 10) }));
}

/* ── Addresses ── */

export async function listAddresses(userId: string) {
  return getDb().select().from(s.address).where(eq(s.address.userId, userId)).orderBy(desc(s.address.isDefault), desc(s.address.createdAt));
}

export async function countAddresses(userId: string) {
  return getDb().$count(s.address, eq(s.address.userId, userId));
}

export async function zoneExists(zoneId: number) {
  const [z] = await getDb().select({ id: s.shippingZone.id }).from(s.shippingZone).where(and(eq(s.shippingZone.id, zoneId), eq(s.shippingZone.active, true)));
  return !!z;
}

type AddressInput = { label?: string; recipient: string; phone: string; line1: string; city: string; state: string; zoneId: number };

export async function insertAddress(userId: string, a: AddressInput, isDefault: boolean) {
  await getDb().insert(s.address).values({ ...a, label: a.label ?? "Home", userId, isDefault });
}

export async function saveAddressIfNew(userId: string, a: AddressInput) {
  const db = getDb();
  const [dupe] = await db.select({ id: s.address.id }).from(s.address).where(and(eq(s.address.userId, userId), eq(s.address.line1, a.line1)));
  if (dupe) return;
  const count = await countAddresses(userId);
  if (count >= 10) return;
  await insertAddress(userId, a, count === 0);
}

export async function deleteAddress(userId: string, id: number) {
  await getDb().delete(s.address).where(and(eq(s.address.id, id), eq(s.address.userId, userId)));
}

export async function setDefaultAddress(userId: string, id: number) {
  await getDb().transaction(async (tx) => {
    await tx.update(s.address).set({ isDefault: false }).where(eq(s.address.userId, userId));
    await tx.update(s.address).set({ isDefault: true }).where(and(eq(s.address.id, id), eq(s.address.userId, userId)));
  });
}

/* ── Privacy ── */

export async function credentialHash(userId: string) {
  const [cred] = await getDb()
    .select({ hash: s.account.password })
    .from(s.account)
    .where(and(eq(s.account.userId, userId), eq(s.account.providerId, "credential")));
  return cred?.hash ?? null;
}

/**
 * Delete a customer. Orders are kept for accounting (user_id → null by FK);
 * marketing, alerts, quiz answers, reviews and saved data are removed.
 */
export async function deleteCustomer(userId: string, email: string) {
  const e = email.toLowerCase();
  await getDb().transaction(async (tx) => {
    await tx.delete(s.subscriber).where(eq(s.subscriber.email, e));
    await tx.delete(s.stockAlert).where(eq(s.stockAlert.email, e));
    await tx.delete(s.quizResult).where(or(eq(s.quizResult.userId, userId), eq(s.quizResult.email, e)));
    await tx.delete(s.review).where(eq(s.review.userId, userId));
    await tx.update(s.cart).set({ email: null }).where(eq(s.cart.email, e));
    // Cascades: sessions, accounts, profile, addresses, favourites, referral code, push subscriptions.
    await tx.delete(s.user).where(eq(s.user.id, userId));
  });
}

/** Everything we hold about the signed-in customer (NDPA/GDPR export). */
export async function exportData(userId: string, email: string) {
  const db = getDb();
  const e = email.toLowerCase();
  const [u] = await db
    .select({ id: s.user.id, name: s.user.name, email: s.user.email, createdAt: s.user.createdAt })
    .from(s.user)
    .where(eq(s.user.id, userId));
  const orders = await listMyOrders(userId, email, 500);
  const orderIds = orders.map((o) => o.id);
  const [profile, addresses, items, favourites, reviews, quiz, subscribed, alerts] = await Promise.all([
    getProfile(userId),
    listAddresses(userId),
    orderIds.length ? db.select().from(s.orderItem).where(inArray(s.orderItem.orderId, orderIds)) : Promise.resolve([]),
    db.select().from(s.favourite).where(eq(s.favourite.userId, userId)),
    db.select().from(s.review).where(eq(s.review.userId, userId)),
    db.select().from(s.quizResult).where(or(eq(s.quizResult.userId, userId), eq(s.quizResult.email, e))),
    db.select().from(s.subscriber).where(eq(s.subscriber.email, e)),
    db.select().from(s.stockAlert).where(eq(s.stockAlert.email, e)),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    account: u,
    profile,
    addresses,
    orders: orders.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) })),
    favourites,
    reviews,
    quizResults: quiz,
    newsletter: subscribed,
    backInStockAlerts: alerts,
  };
}
