import { and, eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { closeUnpaidOrder, createOrder, settlePayment } from "@/features/checkout/service";
import { quote } from "@/features/checkout/pricing";
import { getOrCreateReferralCode } from "@/features/account/repository";
import type { VerifiedTransaction } from "@/lib/paystack";
import { cartLinesFor, checkoutInput, cleanup, makeProduct, makeUser, stockOf, testEmail } from "./helpers";
import { closeTestDb } from "./db";

const db = () => getDb();

afterAll(async () => {
  await cleanup();
  await closeTestDb();
});

const verified = (reference: string, amount: number, extra: Partial<VerifiedTransaction> = {}): VerifiedTransaction => ({
  status: "success",
  reference,
  amount,
  currency: "NGN",
  channel: "card",
  ...extra,
});

async function placed(opts: { stock?: number; qty?: number; email?: string; code?: string | null; userId?: string | null } = {}) {
  const { variant } = await makeProduct({ stock: opts.stock ?? 5 });
  const { lines } = await cartLinesFor([{ variantId: variant.id, qty: opts.qty ?? 1 }]);
  const email = opts.email ?? testEmail("buyer");
  const res = await createOrder(await checkoutInput(lines, email, { code: opts.code ?? null, userId: opts.userId ?? null }));
  return { ...res, variant, email };
}

const events = async (orderId: number) => (await db().select().from(s.orderEvent).where(eq(s.orderEvent.orderId, orderId))).map((e) => e.type);

describe("stock reservation", () => {
  it("never oversells under concurrent checkouts", async () => {
    const { variant } = await makeProduct({ stock: 3 });
    const attempts = await Promise.allSettled(
      Array.from({ length: 6 }, async () => {
        const { lines } = await cartLinesFor([{ variantId: variant.id, qty: 1 }]);
        return createOrder(await checkoutInput(lines, testEmail("race")));
      }),
    );
    expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(3);
    expect(await stockOf(variant.id)).toBe(0);
  });

  it("returns stock and the coupon use when an unpaid order expires", async () => {
    const { order, variant } = await placed({ stock: 4, qty: 2 });
    expect(await stockOf(variant.id)).toBe(2);
    expect(await closeUnpaidOrder(order.id, "expired", "test")).toBe(true);
    expect(await stockOf(variant.id)).toBe(4);
    // Idempotent
    expect(await closeUnpaidOrder(order.id, "expired", "test")).toBe(false);
    expect(await stockOf(variant.id)).toBe(4);
  });
});

describe("payment settlement", () => {
  it("marks paid once, idempotently, and logs it on the timeline", async () => {
    const { order, reference } = await placed();
    const v = verified(reference, order.totalKobo);
    expect((await settlePayment(reference, v)).outcome).toBe("paid");
    expect((await settlePayment(reference, v)).outcome).toBe("already_paid");
    const [o] = await db().select().from(s.order).where(eq(s.order.id, order.id));
    expect(o.status).toBe("confirmed");
    expect(o.paidAt).not.toBeNull();
    expect((await events(order.id)).filter((t) => t === "paid")).toHaveLength(1);
  });

  it("flags an amount mismatch and never confirms the order", async () => {
    const { order, reference } = await placed();
    const r = await settlePayment(reference, verified(reference, order.totalKobo - 100));
    expect(r.outcome).toBe("flagged");
    const [o] = await db().select().from(s.order).where(eq(s.order.id, order.id));
    expect(o.status).toBe("pending_payment");
    expect(await events(order.id)).toContain("payment_problem");
  });

  it("flags a currency mismatch", async () => {
    const { order, reference } = await placed();
    expect((await settlePayment(reference, verified(reference, order.totalKobo, { currency: "USD" }))).outcome).toBe("flagged");
  });

  it("records a failed payment and keeps the order payable", async () => {
    const { order, reference } = await placed();
    expect((await settlePayment(reference, verified(reference, order.totalKobo, { status: "failed" }))).outcome).toBe("failed");
    const [p] = await db().select().from(s.payment).where(eq(s.payment.reference, reference));
    expect(p.status).toBe("failed");
    const [o] = await db().select().from(s.order).where(eq(s.order.id, order.id));
    expect(o.status).toBe("pending_payment");
  });

  it("accepts a late payment after expiry when stock is still there", async () => {
    const { order, reference, variant } = await placed({ stock: 3 });
    await closeUnpaidOrder(order.id, "expired", "test");
    expect(await stockOf(variant.id)).toBe(3);
    expect((await settlePayment(reference, verified(reference, order.totalKobo))).outcome).toBe("paid");
    expect(await stockOf(variant.id)).toBe(2);
    expect(await events(order.id)).toContain("late_payment_accepted");
  });

  it("flags a late payment when the stock is gone", async () => {
    const { order, reference, variant } = await placed({ stock: 1 });
    await closeUnpaidOrder(order.id, "expired", "test");
    await db().update(s.productVariant).set({ stock: 0 }).where(eq(s.productVariant.id, variant.id));
    const r = await settlePayment(reference, verified(reference, order.totalKobo));
    expect(r.outcome).toBe("flagged");
  });

  it("flags a second (duplicate) payment on an already paid order", async () => {
    const { order, reference } = await placed();
    await settlePayment(reference, verified(reference, order.totalKobo));
    const [second] = await db().insert(s.payment).values({ orderId: order.id, reference: `${order.number}-DUP`, amountKobo: order.totalKobo }).returning();
    const r = await settlePayment(second.reference, verified(second.reference, order.totalKobo));
    expect(r.outcome).toBe("flagged");
  });

  it("ignores unknown references", async () => {
    expect((await settlePayment("NOPE-REF", null)).outcome).toBe("unknown");
  });
});

describe("codes", () => {
  it("lets each email use a coupon once", async () => {
    const code = `VT${Date.now().toString(36).toUpperCase()}`;
    await db().insert(s.coupon).values({ code, kind: "percent", value: 10 });
    const email = testEmail("coupon");
    const first = await placed({ email, code });
    expect(first.order.discountKobo).toBeGreaterThan(0);
    await expect(placed({ email, code })).rejects.toThrow(/already used/i);
  });

  it("keeps welcome codes for first orders only", async () => {
    const code = `VTW${Date.now().toString(36).toUpperCase()}`;
    await db().insert(s.coupon).values({ code, kind: "percent", value: 10, source: "welcome" });
    const email = testEmail("welcome");
    const { order, reference } = await placed({ email });
    await settlePayment(reference, verified(reference, order.totalKobo));
    const q = await quote({ lines: [{ unitKobo: 2_000_000, qty: 1 }], code, email });
    expect(q.discountError).toMatch(/first order/i);
  });

  it("rewards a referrer once, never for self-referral", async () => {
    const referrer = await makeUser(testEmail("referrer"), "Ada Referrer");
    const code = await getOrCreateReferralCode(referrer.id, referrer.name);
    // Self-referral refused
    const self = await quote({ lines: [{ unitKobo: 3_000_000, qty: 1 }], code, email: referrer.email, userId: referrer.id });
    expect(self.discountError).toMatch(/own referral/i);

    const friend = testEmail("friend");
    const { order, reference } = await placed({ email: friend, code, qty: 2 }); // ₦40,000: above the referral minimum
    expect(order.referralCode).toBe(code);
    await settlePayment(reference, verified(reference, order.totalKobo));
    const rewards = await db().select().from(s.referralReward).where(eq(s.referralReward.referrerUserId, referrer.id));
    expect(rewards).toHaveLength(1);
    const [reward] = await db().select().from(s.coupon).where(and(eq(s.coupon.ownerEmail, referrer.email), eq(s.coupon.source, "referral")));
    expect(reward.maxUses).toBe(1);
    // Friend's second order can't use a referral code again
    const again = await quote({ lines: [{ unitKobo: 3_000_000, qty: 1 }], code, email: friend });
    expect(again.discountError).toMatch(/first order/i);
  });
});
