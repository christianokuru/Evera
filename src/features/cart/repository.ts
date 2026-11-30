import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb, type Conn } from "@/db";
import * as s from "@/db/schema";

/** Cart data access. Prices and stock are always read live (never trusted from the client). */

export async function findOpenCart(id: string) {
  const [row] = await getDb().select({ id: s.cart.id, convertedAt: s.cart.convertedAt }).from(s.cart).where(eq(s.cart.id, id));
  return row && !row.convertedAt ? row : null;
}

export async function insertCart(id: string, userId: string | null, email: string | null) {
  await getDb().insert(s.cart).values({ id, userId, email });
}

export async function touchCart(id: string, patch: { userId?: string; email?: string; resetReminders?: boolean } = {}) {
  await getDb()
    .update(s.cart)
    .set({
      ...(patch.userId ? { userId: patch.userId } : {}),
      ...(patch.email ? { email: patch.email } : {}),
      ...(patch.resetReminders ? { remindersSent: 0 } : {}),
      lastActiveAt: new Date(),
    })
    .where(eq(s.cart.id, id));
}

export async function listItems(cartId: string) {
  return getDb().select().from(s.cartItem).where(eq(s.cartItem.cartId, cartId)).orderBy(s.cartItem.id);
}

export async function variantsForCart(ids: number[]) {
  if (!ids.length) return [];
  return getDb()
    .select({
      id: s.productVariant.id,
      name: s.productVariant.name,
      priceKobo: s.productVariant.priceKobo,
      compareAtKobo: s.productVariant.compareAtKobo,
      stock: s.productVariant.stock,
      active: s.productVariant.active,
      productId: s.product.id,
      productSlug: s.product.slug,
      productName: s.product.name,
      status: s.product.status,
      imageUrl: sql<string | null>`(select url from product_image pi where pi.product_id = ${s.product.id} order by pi.sort, pi.id limit 1)`,
    })
    .from(s.productVariant)
    .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .where(inArray(s.productVariant.id, ids));
}

export async function bundlesForCart(ids: number[]) {
  if (!ids.length) return { bundles: [], parts: [] };
  const db = getDb();
  const [bundles, parts] = await Promise.all([
    db.select().from(s.bundle).where(inArray(s.bundle.id, ids)),
    db
      .select({
        bundleId: s.bundleItem.bundleId,
        variantId: s.bundleItem.variantId,
        qty: s.bundleItem.qty,
        priceKobo: s.productVariant.priceKobo,
        stock: s.productVariant.stock,
        active: s.productVariant.active,
        status: s.product.status,
      })
      .from(s.bundleItem)
      .innerJoin(s.productVariant, eq(s.productVariant.id, s.bundleItem.variantId))
      .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
      .where(inArray(s.bundleItem.bundleId, ids)),
  ]);
  return { bundles, parts };
}

export async function variantAvailability(variantId: number) {
  const [v] = await getDb()
    .select({ stock: s.productVariant.stock, active: s.productVariant.active, status: s.product.status })
    .from(s.productVariant)
    .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .where(eq(s.productVariant.id, variantId));
  return v ?? null;
}

export async function activeBundle(bundleId: number) {
  const [b] = await getDb().select({ id: s.bundle.id, active: s.bundle.active }).from(s.bundle).where(eq(s.bundle.id, bundleId));
  return b?.active ? b : null;
}

export async function findItem(cartId: string, key: { variantId: number } | { bundleId: number }) {
  const cond = "variantId" in key ? eq(s.cartItem.variantId, key.variantId) : eq(s.cartItem.bundleId, key.bundleId);
  const [row] = await getDb().select().from(s.cartItem).where(and(eq(s.cartItem.cartId, cartId), cond));
  return row ?? null;
}

/** Upsert a line to an absolute quantity (concurrency-safe). */
export async function upsertItem(cartId: string, key: { variantId: number } | { bundleId: number }, qty: number) {
  const db = getDb();
  if ("variantId" in key) {
    await db
      .insert(s.cartItem)
      .values({ cartId, variantId: key.variantId, qty })
      .onConflictDoUpdate({ target: [s.cartItem.cartId, s.cartItem.variantId], set: { qty } });
  } else {
    await db
      .insert(s.cartItem)
      .values({ cartId, bundleId: key.bundleId, qty })
      .onConflictDoUpdate({ target: [s.cartItem.cartId, s.cartItem.bundleId], set: { qty } });
  }
}

export async function setItemQty(cartId: string, itemId: number, qty: number) {
  await getDb().update(s.cartItem).set({ qty }).where(and(eq(s.cartItem.id, itemId), eq(s.cartItem.cartId, cartId)));
}

export async function deleteItem(cartId: string, itemId: number) {
  await getDb().delete(s.cartItem).where(and(eq(s.cartItem.id, itemId), eq(s.cartItem.cartId, cartId)));
}

export async function markConverted(cartId: string, conn: Conn = getDb()) {
  await conn.delete(s.cartItem).where(eq(s.cartItem.cartId, cartId));
  await conn.update(s.cart).set({ convertedAt: new Date() }).where(eq(s.cart.id, cartId));
}

export async function setCartEmail(cartId: string, email: string) {
  await getDb().update(s.cart).set({ email, lastActiveAt: new Date() }).where(eq(s.cart.id, cartId));
}

/** Most recent open cart of a user (to merge into on sign-in). */
export async function latestUserCart(userId: string, exceptId: string) {
  const [row] = await getDb()
    .select({ id: s.cart.id })
    .from(s.cart)
    .where(and(eq(s.cart.userId, userId), sql`${s.cart.convertedAt} is null`, sql`${s.cart.id} <> ${exceptId}`))
    .orderBy(sql`${s.cart.lastActiveAt} desc`)
    .limit(1);
  return row?.id ?? null;
}
