import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { randomToken } from "@/lib/crypto";
import * as repo from "./repository";
import { cartCount, MAX_LINE_QTY, type CartLine } from "./types";

export { MAX_LINE_QTY };

export const CART_COOKIE = "ev_cart";
const CART_MAX_AGE = 60 * 60 * 24 * 60;

export type { CartLine } from "./types";
export { cartCount, cartSubtotal } from "./types";

const secureCookies = () => (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");

export async function readCartId() {
  await connection();
  const id = (await cookies()).get(CART_COOKIE)?.value;
  return id && /^[A-Za-z0-9_-]{20,64}$/.test(id) ? id : null;
}

/** Creates the cart row + cookie if needed. Only from Server Actions / route handlers. */
export async function ensureCart(userId?: string | null, email?: string | null) {
  const existing = await readCartId();
  if (existing && (await repo.findOpenCart(existing))) return existing; // cookie already set: leaving it alone avoids a full page rebuild
  const id = randomToken(24);
  await repo.insertCart(id, userId ?? null, email ?? null);
  (await cookies()).set(CART_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: secureCookies(), path: "/", maxAge: CART_MAX_AGE });
  return id;
}

/** Live cart lines: prices and stock read fresh, unavailable lines flagged. */
export async function getCartLines(cartId: string | null): Promise<CartLine[]> {
  if (!cartId) return [];
  const items = await repo.listItems(cartId);
  if (!items.length) return [];
  const variantIds = items.map((i) => i.variantId).filter((x): x is number => !!x);
  const bundleIds = items.map((i) => i.bundleId).filter((x): x is number => !!x);
  const [variants, { bundles, parts }] = await Promise.all([repo.variantsForCart(variantIds), repo.bundlesForCart(bundleIds)]);

  const lines: CartLine[] = [];
  for (const it of items) {
    if (it.variantId) {
      const v = variants.find((x) => x.id === it.variantId);
      if (!v) continue;
      lines.push({
        kind: "variant",
        itemId: it.id,
        variantId: v.id,
        productId: v.productId,
        productSlug: v.productSlug,
        name: v.productName,
        size: v.name,
        imageUrl: v.imageUrl,
        unitKobo: v.priceKobo,
        compareAtKobo: v.compareAtKobo,
        qty: it.qty,
        stock: v.stock,
        sellable: v.active && v.status === "active",
        available: v.active && v.status === "active" && v.stock >= it.qty,
      });
    } else if (it.bundleId) {
      const b = bundles.find((x) => x.id === it.bundleId);
      if (!b) continue;
      const ps = parts.filter((p) => p.bundleId === b.id);
      const stock = ps.length ? Math.min(...ps.map((p) => Math.floor(p.stock / p.qty))) : 0;
      lines.push({
        kind: "bundle",
        itemId: it.id,
        bundleId: b.id,
        bundleSlug: b.slug,
        name: b.name,
        size: "Ritual set",
        imageUrl: b.imageUrl,
        unitKobo: b.priceKobo,
        compareAtKobo: ps.reduce((sum, p) => sum + p.priceKobo * p.qty, 0) || null,
        qty: it.qty,
        stock,
        sellable: b.active && ps.length > 0 && ps.every((p) => p.active && p.status === "active"),
        available: b.active && ps.length > 0 && ps.every((p) => p.active && p.status === "active") && stock >= it.qty,
        parts: ps.map((p) => ({ variantId: p.variantId, qty: p.qty })),
      });
    }
  }
  return lines;
}

export async function getCurrentCartLines() {
  return getCartLines(await readCartId());
}

/** The bag plus when it was read, for the browser copy (see bag-store). */
export async function getCurrentBag() {
  const lines = await getCurrentCartLines();
  return { lines, at: Date.now() };
}


/** Expand cart lines into per-variant quantities (bundles → their variants). */
export function variantDemand(lines: { kind: string; qty: number; variantId?: number; parts?: { variantId: number; qty: number }[] }[]) {
  const map = new Map<number, number>();
  for (const l of lines) {
    if (l.kind === "variant" && l.variantId) map.set(l.variantId, (map.get(l.variantId) ?? 0) + l.qty);
    else for (const p of l.parts ?? []) map.set(p.variantId, (map.get(p.variantId) ?? 0) + p.qty * l.qty);
  }
  return map;
}

export class CartError extends Error {}

/** Add to bag, capped by stock and the per-line limit. Returns the new item count. */
export async function addItems(items: ({ variantId: number; qty: number } | { bundleId: number; qty: number })[], who: { userId?: string; email?: string }) {
  const cartId = await ensureCart(who.userId, who.email);
  let capped = false;
  for (const it of items) {
    if ("variantId" in it) {
      const [v, existing] = await Promise.all([repo.variantAvailability(it.variantId), repo.findItem(cartId, { variantId: it.variantId })]);
      if (!v || !v.active || v.status !== "active") throw new CartError("That item isn't available.");
      if (v.stock < 1) throw new CartError("This is sold out right now.");
      const want = (existing?.qty ?? 0) + it.qty;
      const qty = Math.min(want, v.stock, MAX_LINE_QTY);
      if (qty < want) capped = true;
      await repo.upsertItem(cartId, { variantId: it.variantId }, qty);
    } else {
      const [active, existing] = await Promise.all([repo.activeBundle(it.bundleId), repo.findItem(cartId, { bundleId: it.bundleId })]);
      if (!active) throw new CartError("That ritual set isn't available.");
      const want = (existing?.qty ?? 0) + it.qty;
      const qty = Math.min(want, MAX_LINE_QTY);
      if (qty < want) capped = true;
      await repo.upsertItem(cartId, { bundleId: it.bundleId }, qty);
    }
  }
  const [, lines] = await Promise.all([repo.touchCart(cartId, { userId: who.userId, email: who.email, resetReminders: true }), getCartLines(cartId)]);
  return { lines, count: cartCount(lines), capped };
}

/** Set a line's quantity (0 removes). Returns the updated lines and a note when capped by stock. */
export async function setQty(itemId: number, qty: number): Promise<{ lines: CartLine[]; note: string | null }> {
  const cartId = await readCartId();
  if (!cartId) return { lines: [], note: null };
  if (qty === 0) {
    await Promise.all([repo.deleteItem(cartId, itemId), repo.touchCart(cartId)]);
    return { lines: await getCartLines(cartId), note: null };
  }
  const lines = await getCartLines(cartId);
  const line = lines.find((l) => l.itemId === itemId);
  if (!line) return { lines, note: "That item is no longer in your bag." };
  const capped = Math.min(qty, Math.max(line.stock, 1), MAX_LINE_QTY);
  await Promise.all([repo.setItemQty(cartId, itemId, capped), repo.touchCart(cartId)]);
  // Same read, updated in memory: saves a second round of queries.
  const next = lines.map((l) => (l.itemId === itemId ? { ...l, qty: capped, available: l.sellable && l.stock >= capped } : l));
  return { lines: next, note: capped < qty ? `Only ${line.stock} available.` : null };
}

export async function saveCartEmail(email: string) {
  const cartId = await readCartId();
  if (cartId) await repo.setCartEmail(cartId, email);
}

export async function clearCart(cartId: string) {
  await repo.markConverted(cartId);
}
