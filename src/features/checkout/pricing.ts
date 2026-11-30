import "server-only";
import { getDb, type Conn } from "@/db";
import { formatNaira } from "@/lib/money";
import type { CartLine } from "@/features/cart/service";
import * as repo from "./repository";

/** Referral programme: friend saves, referrer earns (kobo). */
export const REFERRAL_FRIEND_OFF_KOBO = 5_000_00;
export const REFERRAL_REWARD_KOBO = 5_000_00;
export const REFERRAL_MIN_SUBTOTAL_KOBO = 25_000_00;
/** Paystack's minimum is ₦50; we refuse anything below ₦1,000 as a safety net. */
export const MIN_ORDER_TOTAL_KOBO = 1_000_00;

export type Quote = {
  subtotalKobo: number;
  discountKobo: number;
  deliveryKobo: number;
  totalKobo: number;
  freeDeliveryFromKobo: number | null;
  coupon: { id: number; code: string } | null;
  referral: { code: string; referrerUserId: string } | null;
  discountLabel: string | null;
  discountError: string | null;
  zone: { id: number; name: string; etaText: string } | null;
};

export type QuoteInput = {
  lines: Pick<CartLine, "unitKobo" | "qty">[];
  zoneId?: number | null;
  code?: string | null;
  email?: string | null;
  userId?: string | null;
};

/**
 * Server-side totals. The code field accepts a coupon OR a friend's referral
 * code; only one discount applies per order. Never trusts client prices.
 */
export async function quote(input: QuoteInput, conn: Conn = getDb()): Promise<Quote> {
  const subtotal = input.lines.reduce((sum, l) => sum + l.unitKobo * l.qty, 0);
  const email = input.email?.trim().toLowerCase() || null;

  let discount = 0;
  let coupon: Quote["coupon"] = null;
  let referral: Quote["referral"] = null;
  let discountLabel: string | null = null;
  let discountError: string | null = null;

  const code = input.code?.trim().toUpperCase() || null;
  if (code) {
    const c = await repo.findCoupon(conn, code);
    if (c) {
      const now = Date.now();
      if (!c.active) discountError = "This code is no longer active.";
      else if (c.startsAt && +c.startsAt > now) discountError = "This code isn't active yet.";
      else if (c.endsAt && +c.endsAt < now) discountError = "This code has expired.";
      else if (c.maxUses !== null && c.usedCount >= c.maxUses) discountError = "This code has been fully used.";
      else if (subtotal < c.minSubtotalKobo) discountError = `Spend at least ${formatNaira(c.minSubtotalKobo)} to use this code.`;
      else if (c.ownerEmail && (!email || c.ownerEmail !== email)) discountError = "This code belongs to another account. Use the email it was sent to.";
      else if (email && (await repo.hasRedeemed(conn, c.id, email))) discountError = "You've already used this code.";
      else if (c.source === "welcome" && email && (await repo.hasPaidOrder(conn, email))) discountError = "Welcome codes are for your first order.";
      if (!discountError) {
        discount = c.kind === "percent" ? Math.floor((subtotal * c.value) / 100) : c.value;
        coupon = { id: c.id, code: c.code };
        discountLabel = c.kind === "percent" ? `${c.code} · ${c.value}% off` : c.code;
      }
    } else {
      const r = await repo.findReferral(conn, code);
      if (!r) discountError = "That code isn't valid.";
      else if ((input.userId && input.userId === r.userId) || (email && email === r.email.toLowerCase())) discountError = "You can't use your own referral code.";
      else if (subtotal < REFERRAL_MIN_SUBTOTAL_KOBO) discountError = `Spend at least ${formatNaira(REFERRAL_MIN_SUBTOTAL_KOBO)} to use a referral code.`;
      else if (email && (await repo.hasPaidOrder(conn, email))) discountError = "Referral codes are for your first order.";
      else {
        discount = REFERRAL_FRIEND_OFF_KOBO;
        referral = { code: r.code, referrerUserId: r.userId };
        discountLabel = `Friend's gift · ${r.code}`;
      }
    }
  }
  discount = Math.min(discount, subtotal);

  const zones = await repo.activeZones(conn);
  const thresholds = zones.map((z) => z.freeOverKobo).filter((x): x is number => !!x);
  let freeFrom = thresholds.length ? Math.min(...thresholds) : null;
  let delivery = 0;
  let zone: Quote["zone"] = null;
  if (input.zoneId) {
    const z = zones.find((x) => x.id === input.zoneId);
    if (z) {
      zone = { id: z.id, name: z.name, etaText: z.etaText };
      freeFrom = z.freeOverKobo;
      delivery = z.freeOverKobo && subtotal - discount >= z.freeOverKobo ? 0 : z.feeKobo;
    }
  }

  return {
    subtotalKobo: subtotal,
    discountKobo: discount,
    deliveryKobo: delivery,
    totalKobo: Math.max(0, subtotal - discount + delivery),
    freeDeliveryFromKobo: freeFrom,
    coupon,
    referral,
    discountLabel,
    discountError,
    zone,
  };
}
