import { eq, inArray, like } from "drizzle-orm";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { getCartLines } from "@/features/cart/service";
import type { CheckoutInput } from "@/features/checkout/service";
import { randomToken } from "@/lib/crypto";

export const TEST_PREFIX = "vitest";
const hex = () => randomToken(6).toLowerCase().replace(/[^a-z0-9]/g, "x");
export const testEmail = (tag: string) => `${TEST_PREFIX}-${tag}-${hex()}@example.com`;
const db = () => getDb();

/** A throwaway active product with one variant. */
export async function makeProduct(opts: { stock: number; priceNaira?: number; daysSupply?: number }) {
  const slug = `${TEST_PREFIX}-${hex()}`;
  const [p] = await db().insert(s.product).values({ slug, name: `Test ${slug}`, status: "active", daysSupply: opts.daysSupply ?? 30 }).returning();
  const [v] = await db()
    .insert(s.productVariant)
    .values({ productId: p.id, name: "30 ml", sku: slug.toUpperCase(), priceKobo: (opts.priceNaira ?? 20000) * 100, stock: opts.stock })
    .returning();
  return { product: p, variant: v };
}

export async function stockOf(variantId: number) {
  const [v] = await db().select({ stock: s.productVariant.stock }).from(s.productVariant).where(eq(s.productVariant.id, variantId));
  return v.stock;
}

export async function anyZone() {
  const [z] = await db().select().from(s.shippingZone).where(eq(s.shippingZone.active, true)).limit(1);
  if (!z) throw new Error("No delivery zone in the dev database. Run npm run seed first.");
  return z;
}

const createdCarts: string[] = [];

/** Builds real CartLines through the same code path checkout uses. */
export async function cartLinesFor(items: { variantId: number; qty: number }[]) {
  const cartId = randomToken(24);
  createdCarts.push(cartId);
  await db().insert(s.cart).values({ id: cartId });
  await db().insert(s.cartItem).values(items.map((i) => ({ cartId, variantId: i.variantId, qty: i.qty })));
  return { cartId, lines: await getCartLines(cartId) };
}

export async function checkoutInput(lines: CheckoutInput["lines"], email: string, extra: Partial<CheckoutInput> = {}): Promise<CheckoutInput> {
  const zone = await anyZone();
  return {
    lines,
    email,
    phone: "+2348031234567",
    name: "Vitest Buyer",
    zoneId: zone.id,
    addressLine: "12 Test Street",
    city: "Ikeja",
    state: "Lagos",
    notes: null,
    giftNote: null,
    code: null,
    userId: null,
    ...extra,
  };
}

export async function makeUser(email: string, name = "Vitest User") {
  const [u] = await db().insert(s.user).values({ id: crypto.randomUUID(), name, email, emailVerified: true }).returning();
  return u;
}

/** Removes everything the tests created (only rows with the test prefix). */
export async function cleanup() {
  const emails = (await db().select({ email: s.order.email }).from(s.order).where(like(s.order.email, `${TEST_PREFIX}-%`))).map((r) => r.email);
  if (emails.length) {
    await db().delete(s.couponRedemption).where(inArray(s.couponRedemption.email, emails));
    await db().delete(s.referralReward).where(inArray(s.referralReward.refereeEmail, emails));
    await db().delete(s.order).where(inArray(s.order.email, emails));
  }
  await db().delete(s.coupon).where(like(s.coupon.code, "VT%"));
  await db().delete(s.coupon).where(like(s.coupon.ownerEmail, `${TEST_PREFIX}-%`));
  await db().delete(s.product).where(like(s.product.slug, `${TEST_PREFIX}-%`));
  await db().delete(s.reminderLog).where(like(s.reminderLog.key, `${TEST_PREFIX}-%`));
  await db().delete(s.user).where(like(s.user.email, `${TEST_PREFIX}-%`));
  if (createdCarts.length) await db().delete(s.cart).where(inArray(s.cart.id, createdCarts.splice(0)));
}
