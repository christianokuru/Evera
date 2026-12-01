import "server-only";
import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import type { CartLine } from "@/features/cart/service";
import { variantDemand } from "@/features/cart/service";
import { randomCode } from "@/lib/crypto";
import { appUrl, emails, type OrderEmailData } from "@/lib/email";
import { formatNaira } from "@/lib/money";
import { canTransition, STATUS_LABEL, type OrderStatus } from "@/lib/order-status";
import { initializeTransaction, verifyTransaction, type VerifiedTransaction } from "@/lib/paystack";
import { pushToAdmin } from "@/lib/push";
import { MIN_ORDER_TOTAL_KOBO, quote, REFERRAL_MIN_SUBTOTAL_KOBO, REFERRAL_REWARD_KOBO } from "./pricing";
import * as repo from "./repository";

export const PAYMENT_WINDOW_MIN = 60;

/** Unguessable order number, e.g. EV-7KQ2-9XHD. */
export const newOrderNumber = () => `EV-${randomCode(4)}-${randomCode(4)}`;
export const newPaymentReference = (orderNumber: string) => `${orderNumber}-${randomCode(6)}`;

export class CheckoutError extends Error {}

export type CheckoutInput = {
  lines: CartLine[];
  email: string;
  phone: string;
  name: string;
  zoneId: number;
  addressLine: string;
  city: string;
  state: string;
  notes: string | null;
  giftNote: string | null;
  code: string | null;
  userId: string | null;
};

/**
 * Admin restock: refresh cached product pages in the background.
 * Checkout itself doesn't revalidate (stock on cached pages refreshes within minutes,
 * and the bag + checkout always read live stock).
 */
function stockChanged() {
  try {
    revalidateTag("catalogue", "max");
  } catch {
    /* outside a request (tests, cron) */
  }
}

/**
 * Create an order from live cart lines in ONE transaction:
 * quote → stock reservation (atomic, fixed order) → coupon use → order + items + payment + event.
 */
export async function createOrder(input: CheckoutInput) {
  if (!input.lines.length) throw new CheckoutError("Your bag is empty.");
  const unavailable = input.lines.find((l) => !l.available);
  if (unavailable) throw new CheckoutError(`${unavailable.name} (${unavailable.size}) is no longer available in that quantity. Please update your bag.`);

  const result = await getDb().transaction(async (tx) => {
    const q = await quote({ lines: input.lines, zoneId: input.zoneId, code: input.code, email: input.email, userId: input.userId }, tx);
    if (input.code && q.discountError) throw new CheckoutError(q.discountError);
    if (!q.zone) throw new CheckoutError("Choose a valid delivery area.");
    if (q.totalKobo < MIN_ORDER_TOTAL_KOBO) throw new CheckoutError("Order total is too low.");

    const demand = variantDemand(input.lines);
    const shortage = await repo.reserveStock(tx, demand);
    if (shortage) throw new CheckoutError(shortage);

    if (q.coupon && !(await repo.consumeCoupon(tx, q.coupon.id))) throw new CheckoutError("This code has just been fully used.");

    const number = newOrderNumber();
    const [order] = await tx
      .insert(s.order)
      .values({
        number,
        userId: input.userId,
        email: input.email,
        phone: input.phone,
        name: input.name,
        addressLine: input.addressLine,
        city: input.city,
        state: input.state,
        zoneId: q.zone.id,
        zoneName: q.zone.name,
        etaText: q.zone.etaText,
        notes: input.notes,
        giftNote: input.giftNote,
        status: "pending_payment",
        subtotalKobo: q.subtotalKobo,
        discountKobo: q.discountKobo,
        deliveryKobo: q.deliveryKobo,
        totalKobo: q.totalKobo,
        couponId: q.coupon?.id ?? null,
        couponCode: q.coupon?.code ?? null,
        referralCode: q.referral?.code ?? null,
        paymentExpiresAt: new Date(Date.now() + PAYMENT_WINDOW_MIN * 60_000),
      })
      .returning();

    await tx.insert(s.orderItem).values(
      input.lines.map((l) => ({
        orderId: order.id,
        productId: l.kind === "variant" ? l.productId : null,
        variantId: l.kind === "variant" ? l.variantId : null,
        bundleId: l.kind === "bundle" ? l.bundleId : null,
        name: l.name,
        size: l.size,
        imageUrl: l.imageUrl,
        unitKobo: l.unitKobo,
        qty: l.qty,
      })),
    );
    await tx.insert(s.orderReservation).values([...demand].map(([variantId, qty]) => ({ orderId: order.id, variantId, qty })));

    if (q.coupon) {
      const ins = await tx
        .insert(s.couponRedemption)
        .values({ couponId: q.coupon.id, email: input.email, orderId: order.id })
        .onConflictDoNothing()
        .returning({ id: s.couponRedemption.id });
      if (!ins.length) throw new CheckoutError("You've already used this code.");
    }

    const reference = newPaymentReference(number);
    await tx.insert(s.payment).values({ orderId: order.id, reference, amountKobo: q.totalKobo, currency: "NGN" });
    await repo.addEvent(tx, order.id, "placed", { to: "pending_payment", actor: input.email });
    return { order, reference };
  });
  return result;
}

/**
 * Start (or retry) payment for a pending order. Retries always get a fresh reference:
 * Paystack refuses to initialise a reference twice, even one the customer abandoned.
 */
export async function startPayment(orderId: number, { fresh = false }: { fresh?: boolean } = {}) {
  const order = await repo.findOrder(orderId);
  if (!order || order.status !== "pending_payment") throw new CheckoutError("This order can't be paid.");
  if (+order.paymentExpiresAt < Date.now()) throw new CheckoutError("The payment window for this order has closed. Please place a new order.");
  let pending = await repo.latestPendingPayment(orderId);
  if (fresh || !pending || pending.amountKobo !== order.totalKobo) pending = await repo.insertPayment(orderId, newPaymentReference(order.number), order.totalKobo);
  const init = await initializeTransaction({
    email: order.email,
    amountKobo: order.totalKobo,
    reference: pending.reference,
    // Paystack appends ?trxref=…&reference=… itself; adding our own would send it twice.
    callbackUrl: `${appUrl()}/checkout/complete`,
    metadata: { order_number: order.number },
  });
  return init.authorization_url;
}

/** Cancel or expire a still-unpaid order and give its stock + coupon back. Idempotent. */
export async function closeUnpaidOrder(orderId: number, to: "cancelled" | "expired", note: string, actor = "system") {
  const closed = await getDb().transaction(async (tx) => {
    const o = await repo.lockOrder(tx, orderId);
    if (!o || o.status !== "pending_payment") return false;
    await repo.returnReservedStock(tx, orderId);
    await repo.releaseCoupon(tx, orderId, o.couponId);
    await repo.setOrderStatus(tx, orderId, to);
    await repo.abandonPendingPayments(tx, orderId);
    await repo.addEvent(tx, orderId, to, { from: "pending_payment", to, note, actor });
    return true;
  });
  return closed;
}

/** Expire every unpaid order past its payment window (checkout + daily cron). */
export async function expireStaleOrders() {
  let n = 0;
  for (const id of await repo.staleUnpaidOrderIds()) if (await closeUnpaidOrder(id, "expired", "Payment window closed")) n++;
  return n;
}

export async function orderEmailData(orderId: number): Promise<OrderEmailData | null> {
  const o = await repo.findOrder(orderId);
  if (!o) return null;
  const items = await repo.orderItems(getDb(), orderId);
  return {
    number: o.number,
    name: o.name,
    email: o.email,
    totalKobo: o.totalKobo,
    subtotalKobo: o.subtotalKobo,
    discountKobo: o.discountKobo,
    deliveryKobo: o.deliveryKobo,
    addressLine: o.addressLine,
    city: o.city,
    state: o.state,
    phone: o.phone,
    etaText: o.etaText,
    tracking: o.tracking,
    couponCode: o.couponCode,
    giftNote: o.giftNote,
    userId: o.userId,
    items: items.map((i) => ({ name: i.name, size: i.size, qty: i.qty, unitKobo: i.unitKobo })),
  };
}

export type SettleResult =
  | { outcome: "paid" | "already_paid"; orderNumber: string }
  | { outcome: "pending" | "failed"; orderNumber: string }
  | { outcome: "flagged"; orderNumber: string; reason: string }
  | { outcome: "unknown" };

/**
 * Verify server-to-server by OUR reference and settle under row locks. Idempotent.
 * Paid only when status, currency and the exact amount match.
 * `verified` can be injected (tests); otherwise Paystack is asked.
 */
export async function settlePayment(reference: string, verified?: VerifiedTransaction | null): Promise<SettleResult> {
  const pay = await repo.findPaymentByReference(reference);
  if (!pay) return { outcome: "unknown" };
  const v = verified === undefined ? await verifyTransaction(reference) : verified;

  const after: (() => Promise<unknown>)[] = [];
  const result = await getDb().transaction(async (tx): Promise<SettleResult> => {
    const order = await repo.lockOrder(tx, pay.orderId);
    if (!order) return { outcome: "unknown" };
    const p = await repo.lockPayment(tx, pay.id);
    if (!p) return { outcome: "unknown" };
    if (p.status === "success") return { outcome: "already_paid", orderNumber: order.number };

    if (!v) return { outcome: "pending", orderNumber: order.number };
    if (v.status !== "success") {
      if (["failed", "abandoned", "reversed"].includes(v.status)) {
        await tx.update(s.payment).set({ status: "failed", raw: v, verifiedAt: new Date() }).where(eqId(p.id));
        await repo.addEvent(tx, order.id, "payment_failed", { note: `Paystack status: ${v.status}` });
        return { outcome: "failed", orderNumber: order.number };
      }
      return { outcome: "pending", orderNumber: order.number };
    }

    // Money was received from here on: always record it.
    const flag = async (reason: string) => {
      await tx
        .update(s.payment)
        .set({ status: "success", paidAmountKobo: v.amount, channel: v.channel ?? null, flagged: reason, raw: v, verifiedAt: new Date() })
        .where(eqId(p.id));
      await repo.addEvent(tx, order.id, "payment_problem", { note: reason });
      const admin = process.env.ADMIN_EMAIL;
      if (admin) after.push(() => emails.paymentProblem(admin, order.number, reason, `${appUrl()}/admin/orders/${order.id}`));
      after.push(() => pushToAdmin({ title: `Payment problem on ${order.number}`, body: reason, url: `/admin/orders/${order.id}`, tag: `order-${order.id}` }));
      return { outcome: "flagged" as const, orderNumber: order.number, reason };
    };

    if (v.reference !== reference) return flag("Reference mismatch from Paystack.");
    if (v.currency !== "NGN") return flag(`Paid in ${v.currency}, expected NGN. Refund needed.`);
    if (v.amount !== p.amountKobo || p.amountKobo !== order.totalKobo) {
      return flag(`Amount mismatch: paid ${formatNaira(v.amount)}, expected ${formatNaira(order.totalKobo)}. Refund or follow up.`);
    }
    if (order.status !== "pending_payment" && order.status !== "expired" && order.status !== "cancelled") {
      return flag("Duplicate payment: this order was already paid. Refund the extra payment.");
    }

    if (order.status === "expired" || order.status === "cancelled") {
      // Late payment: try to take the stock again.
      const items = await repo.orderItems(tx, order.id);
      const demand = new Map<number, number>();
      for (const it of items) {
        if (it.variantId) demand.set(it.variantId, (demand.get(it.variantId) ?? 0) + it.qty);
        if (it.bundleId) for (const pt of await repo.bundleParts(tx, it.bundleId)) demand.set(pt.variantId, (demand.get(pt.variantId) ?? 0) + pt.qty * it.qty);
      }
      const shortage = demand.size ? await repo.reserveStock(tx, demand) : "Order items no longer exist";
      if (shortage) return flag(`Paid after the order ${order.status}, but stock is gone (${shortage}). Refund needed.`);
      await tx.insert(s.orderReservation).values([...demand].map(([variantId, qty]) => ({ orderId: order.id, variantId, qty })));
      await repo.addEvent(tx, order.id, "late_payment_accepted", { note: `Paid after the order ${order.status}; stock reserved again.` });
    }

    const from = order.status as OrderStatus;
    await tx.update(s.payment).set({ status: "success", paidAmountKobo: v.amount, channel: v.channel ?? null, raw: v, verifiedAt: new Date() }).where(eqId(p.id));
    await repo.setOrderStatus(tx, order.id, "confirmed", { paidAt: new Date() });
    await repo.addEvent(tx, order.id, "paid", { from, to: "confirmed", note: `${formatNaira(v.amount)} via ${v.channel ?? "Paystack"} (${reference})` });

    // Referral: reward the referrer once per friend (first paid order only).
    if (order.referralCode) {
      const ref = await repo.referralCodeOwner(tx, order.referralCode);
      if (ref && ref.email.toLowerCase() !== order.email) {
        const inserted = await tx
          .insert(s.referralReward)
          .values({ referrerUserId: ref.userId, refereeEmail: order.email, orderId: order.id })
          .onConflictDoNothing()
          .returning();
        if (inserted.length) {
          const code = `THANKS-${randomCode(6)}`;
          const [c] = await tx
            .insert(s.coupon)
            .values({ code, kind: "fixed", value: REFERRAL_REWARD_KOBO, source: "referral", ownerEmail: ref.email.toLowerCase(), maxUses: 1, minSubtotalKobo: REFERRAL_MIN_SUBTOTAL_KOBO })
            .returning();
          await tx.update(s.referralReward).set({ rewardCouponId: c.id }).where(eqRewardId(inserted[0].id));
          after.push(() => emails.referralReward(ref.email, code, formatNaira(REFERRAL_REWARD_KOBO)));
        }
      }
    }

    after.push(async () => {
      const data = await orderEmailData(order.id);
      if (!data) return;
      await emails.orderConfirmed(data);
      const admin = process.env.ADMIN_EMAIL;
      if (admin) await emails.adminNewOrder(admin, data, `${appUrl()}/admin/orders/${order.id}`);
      await pushToAdmin({ title: `New order ${order.number}`, body: `${formatNaira(order.totalKobo)} · ${order.name} · ${order.city}`, url: `/admin/orders/${order.id}`, tag: `order-${order.id}` });
    });
    return { outcome: "paid", orderNumber: order.number };
  });

  // Side effects only after commit; they never fail the settlement.
  for (const fn of after) await fn().catch((e) => console.warn("[settle] side effect failed", e));
  return result;
}

const eqId = (id: number) => eq(s.payment.id, id);
const eqRewardId = (id: number) => eq(s.referralReward.id, id);

/** Admin status change through the state machine (shared by single + bulk actions). */
export async function changeOrderStatus(orderId: number, to: OrderStatus, opts: { tracking?: string | null; note?: string | null; actor: string }) {
  let restocked: number[] = [];
  const res = await getDb().transaction(async (tx) => {
    const o = await repo.lockOrder(tx, orderId);
    if (!o) return { ok: false as const, error: "Order not found." };
    const from = o.status as OrderStatus;
    if (from === to) return { ok: true as const, changed: false };
    if (!canTransition(from, to)) return { ok: false as const, error: `Can't move from ${STATUS_LABEL[from]} to ${STATUS_LABEL[to]}.` };
    const tracking = opts.tracking?.trim() || o.tracking;
    if (to === "shipped" && !tracking) return { ok: false as const, error: "Add the courier and tracking number before marking as shipped." };

    if (from === "pending_payment") {
      restocked = await repo.returnReservedStock(tx, orderId);
      await repo.releaseCoupon(tx, orderId, o.couponId);
      await repo.abandonPendingPayments(tx, orderId);
    } else if ((to === "cancelled" || to === "refunded") && from !== "delivered" && from !== "shipped") {
      // Paid order stopped before it left: put the stock back.
      restocked = await repo.returnReservedStock(tx, orderId);
    }
    await repo.setOrderStatus(tx, orderId, to, { tracking: tracking ?? null });
    await repo.addEvent(tx, orderId, "status", {
      from,
      to,
      note: opts.note ?? (to === "shipped" && tracking ? `Courier: ${tracking}` : null),
      actor: opts.actor,
    });
    return { ok: true as const, changed: true };
  });
  if (res.ok && res.changed) {
    if (restocked.length) {
      stockChanged();
      await notifyBackInStock(restocked).catch(() => 0);
    }
    if (to === "preparing" || to === "shipped" || to === "delivered" || to === "cancelled" || to === "refunded") {
      const data = await orderEmailData(orderId);
      if (data) await emails.statusUpdate(data, to).catch(() => undefined);
    }
  }
  return res;
}

/** Variants that came back into stock → email the people waiting for them. */
export async function notifyBackInStock(variantIds: number[]) {
  const rows = await repo.dueStockAlerts(variantIds);
  for (const r of rows) {
    await emails.backInStock(r.email, r.name, `${appUrl()}/product/${r.slug}`);
    await repo.markStockAlertSent(r.id);
  }
  return rows.length;
}
