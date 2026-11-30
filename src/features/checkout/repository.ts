import "server-only";
import { and, asc, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { getDb, type Conn, type Tx } from "@/db";
import * as s from "@/db/schema";
import { PAID_STATUSES, type OrderStatus } from "@/lib/order-status";

/** Order, payment, coupon and stock data access. Transactional helpers take a `tx`. */

export async function findCoupon(conn: Conn, code: string) {
  const [c] = await conn.select().from(s.coupon).where(eq(s.coupon.code, code));
  return c ?? null;
}

export async function hasRedeemed(conn: Conn, couponId: number, email: string) {
  const [row] = await conn
    .select({ id: s.couponRedemption.id })
    .from(s.couponRedemption)
    .where(and(eq(s.couponRedemption.couponId, couponId), eq(s.couponRedemption.email, email)));
  return !!row;
}

export async function hasPaidOrder(conn: Conn, email: string) {
  const [row] = await conn
    .select({ id: s.order.id })
    .from(s.order)
    .where(and(eq(s.order.email, email), inArray(s.order.status, [...PAID_STATUSES])))
    .limit(1);
  return !!row;
}

export async function findReferral(conn: Conn, code: string) {
  const [r] = await conn
    .select({ code: s.referralCode.code, userId: s.referralCode.userId, email: s.user.email })
    .from(s.referralCode)
    .innerJoin(s.user, eq(s.user.id, s.referralCode.userId))
    .where(eq(s.referralCode.code, code));
  return r ?? null;
}

export async function activeZones(conn: Conn) {
  return conn.select().from(s.shippingZone).where(eq(s.shippingZone.active, true));
}

/** Atomically consume one coupon use (respects max_uses). */
export async function consumeCoupon(tx: Tx, couponId: number) {
  const res = await tx.execute(
    sql`update coupon set used_count = used_count + 1 where id = ${couponId} and active and (max_uses is null or used_count < max_uses) returning id`,
  );
  return res.rows.length === 1;
}

/**
 * Reserve stock for every variant in fixed id order (deadlock-safe).
 * Returns a message for the first variant that ran out, or null on success.
 */
export async function reserveStock(tx: Tx, demand: Map<number, number>) {
  const ids = [...demand.keys()].sort((a, b) => a - b);
  for (const id of ids) {
    const qty = demand.get(id)!;
    const res = await tx.execute(sql`update product_variant set stock = stock - ${qty} where id = ${id} and active and stock >= ${qty} returning id`);
    if (res.rows.length !== 1) {
      const [v] = await tx
        .select({ name: s.productVariant.name, product: s.product.name, stock: s.productVariant.stock })
        .from(s.productVariant)
        .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
        .where(eq(s.productVariant.id, id));
      return v ? `${v.product} (${v.name}): only ${v.stock} left` : "An item is no longer available";
    }
  }
  return null;
}

/** Put back the stock reserved for an order (fixed order) and forget the reservation. */
export async function returnReservedStock(tx: Tx, orderId: number) {
  const res = await tx.select().from(s.orderReservation).where(eq(s.orderReservation.orderId, orderId)).orderBy(asc(s.orderReservation.variantId));
  for (const r of res) await tx.execute(sql`update product_variant set stock = stock + ${r.qty} where id = ${r.variantId}`);
  await tx.delete(s.orderReservation).where(eq(s.orderReservation.orderId, orderId));
  return res.map((r) => r.variantId);
}

/** Give back the coupon use of an unpaid order. */
export async function releaseCoupon(tx: Tx, orderId: number, couponId: number | null) {
  if (!couponId) return;
  const del = await tx.delete(s.couponRedemption).where(eq(s.couponRedemption.orderId, orderId)).returning();
  if (del.length) await tx.execute(sql`update coupon set used_count = greatest(used_count - 1, 0) where id = ${couponId}`);
}

export async function addEvent(
  conn: Conn,
  orderId: number,
  type: string,
  opts: { from?: string | null; to?: string | null; note?: string | null; actor?: string } = {},
) {
  await conn.insert(s.orderEvent).values({
    orderId,
    type,
    fromStatus: opts.from ?? null,
    toStatus: opts.to ?? null,
    note: opts.note ?? null,
    actor: opts.actor ?? "system",
  });
}

/** Lock the order row (always lock order before payment to avoid deadlocks). */
export async function lockOrder(tx: Tx, orderId: number) {
  const res = await tx.execute<{ id: number }>(sql`select id from "order" where id = ${orderId} for update`);
  if (!res.rows.length) return null;
  const [o] = await tx.select().from(s.order).where(eq(s.order.id, orderId));
  return o ?? null;
}

export async function lockPayment(tx: Tx, paymentId: number) {
  await tx.execute(sql`select id from payment where id = ${paymentId} for update`);
  const [p] = await tx.select().from(s.payment).where(eq(s.payment.id, paymentId));
  return p ?? null;
}

export async function findPaymentByReference(reference: string) {
  const [p] = await getDb().select().from(s.payment).where(eq(s.payment.reference, reference));
  return p ?? null;
}

export async function findOrder(id: number) {
  const [o] = await getDb().select().from(s.order).where(eq(s.order.id, id));
  return o ?? null;
}

export async function findOrderByNumber(number: string) {
  const [o] = await getDb().select().from(s.order).where(eq(s.order.number, number));
  return o ?? null;
}

export async function latestPendingPayment(orderId: number) {
  const [p] = await getDb()
    .select()
    .from(s.payment)
    .where(and(eq(s.payment.orderId, orderId), eq(s.payment.status, "pending")))
    .orderBy(desc(s.payment.createdAt))
    .limit(1);
  return p ?? null;
}

export async function insertPayment(orderId: number, reference: string, amountKobo: number) {
  const [p] = await getDb().insert(s.payment).values({ orderId, reference, amountKobo, currency: "NGN" }).returning();
  return p;
}

export async function orderItems(conn: Conn, orderId: number) {
  return conn.select().from(s.orderItem).where(eq(s.orderItem.orderId, orderId)).orderBy(asc(s.orderItem.id));
}

export async function bundleParts(conn: Conn, bundleId: number) {
  return conn.select().from(s.bundleItem).where(eq(s.bundleItem.bundleId, bundleId));
}

export async function setOrderStatus(conn: Conn, orderId: number, status: OrderStatus, extra: Partial<typeof s.order.$inferInsert> = {}) {
  await conn
    .update(s.order)
    .set({ status, statusChangedAt: new Date(), ...extra })
    .where(eq(s.order.id, orderId));
}

export async function abandonPendingPayments(conn: Conn, orderId: number) {
  await conn.update(s.payment).set({ status: "abandoned" }).where(and(eq(s.payment.orderId, orderId), eq(s.payment.status, "pending")));
}

export async function staleUnpaidOrderIds(limit = 200) {
  const rows = await getDb()
    .select({ id: s.order.id })
    .from(s.order)
    .where(and(eq(s.order.status, "pending_payment"), lt(s.order.paymentExpiresAt, new Date())))
    .limit(limit);
  return rows.map((r) => r.id);
}

export async function referralCodeOwner(conn: Conn, code: string) {
  const [ref] = await conn
    .select({ userId: s.referralCode.userId, email: s.user.email })
    .from(s.referralCode)
    .innerJoin(s.user, eq(s.user.id, s.referralCode.userId))
    .where(eq(s.referralCode.code, code));
  return ref ?? null;
}

/** Waiting back-in-stock alerts for variants that now have stock. */
export async function dueStockAlerts(variantIds: number[]) {
  if (!variantIds.length) return [];
  return getDb()
    .select({ id: s.stockAlert.id, email: s.stockAlert.email, slug: s.product.slug, name: s.product.name })
    .from(s.stockAlert)
    .innerJoin(s.productVariant, eq(s.productVariant.id, s.stockAlert.variantId))
    .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .where(and(inArray(s.stockAlert.variantId, variantIds), sql`${s.stockAlert.notifiedAt} is null`, sql`${s.productVariant.stock} > 0`, eq(s.product.status, "active")));
}

export async function markStockAlertSent(id: number) {
  await getDb().update(s.stockAlert).set({ notifiedAt: new Date() }).where(eq(s.stockAlert.id, id));
}
