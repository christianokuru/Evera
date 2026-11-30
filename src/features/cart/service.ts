import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { randomToken } from "@/lib/crypto";
import * as repo from "./repository";

export const CART_COOKIE = "ev_cart";
const CART_MAX_AGE = 60 * 60 * 24 * 60;
export const MAX_LINE_QTY = 10;

export type CartLine =
  | {
      kind: "variant";
      itemId: number;
      variantId: number;
      productId: number;
      productSlug: string;
      name: string;
      size: string;
      imageUrl: string | null;
      unitKobo: number;
      compareAtKobo: number | null;
      qty: number;
      stock: number;
      available: boolean;
    }
  | {
      kind: "bundle";
      itemId: number;
      bundleId: number;
      bundleSlug: string;
      name: string;
      size: string;
      imageUrl: string | null;
      unitKobo: number;
      compareAtKobo: number | null;
      qty: number;
      stock: number;
      available: boolean;
      parts: { variantId: number; qty: number }[];
    };

const secureCookies = () => (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");

export async function readCartId() {
  await connection();
  const id = (await cookies()).get(CART_COOKIE)?.value;
  return id && /^[A-Za-z0-9_-]{20,64}$/.test(id) ? id : null;
}

/** Creates the cart row + cookie if needed. Only from Server Actions / route handlers. */
export async function ensureCart(userId?: string | null, email?: string | null) {
  let id = await readCartId();
  if (id && !(await repo.findOpenCart(id))) id = null;
  if (!id) {
    id = randomToken(24);
    await repo.insertCart(id, userId ?? null, email ?? null);
  } else {
    await repo.touchCart(id, { userId: userId ?? undefined, email: email ?? undefined });
  }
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

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);
export const cartSubtotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.unitKobo * l.qty, 0);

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
      const v = await repo.variantAvailability(it.variantId);
      if (!v || !v.active || v.status !== "active") throw new CartError("That item isn't available.");
      if (v.stock < 1) throw new CartError("This is sold out right now.");
      const existing = await repo.findItem(cartId, { variantId: it.variantId });
      const want = (existing?.qty ?? 0) + it.qty;
      const qty = Math.min(want, v.stock, MAX_LINE_QTY);
      if (qty < want) capped = true;
      await repo.upsertItem(cartId, { variantId: it.variantId }, qty);
    } else {
      if (!(await repo.activeBundle(it.bundleId))) throw new CartError("That ritual set isn't available.");
      const existing = await repo.findItem(cartId, { bundleId: it.bundleId });
      const want = (existing?.qty ?? 0) + it.qty;
      const qty = Math.min(want, MAX_LINE_QTY);
      if (qty < want) capped = true;
      await repo.upsertItem(cartId, { bundleId: it.bundleId }, qty);
    }
  }
  await repo.touchCart(cartId, { resetReminders: true });
  const lines = await getCartLines(cartId);
  return { count: cartCount(lines), capped };
}

/** Set a line's quantity (0 removes). Returns a note when capped by stock. */
export async function setQty(itemId: number, qty: number) {
  const cartId = await readCartId();
  if (!cartId) throw new CartError("Your bag is empty.");
  if (qty === 0) {
    await repo.deleteItem(cartId, itemId);
    await repo.touchCart(cartId);
    return null;
  }
  const line = (await getCartLines(cartId)).find((l) => l.itemId === itemId);
  if (!line) throw new CartError("That item is no longer in your bag.");
  const capped = Math.min(qty, Math.max(line.stock, 1), MAX_LINE_QTY);
  await repo.setItemQty(cartId, itemId, capped);
  await repo.touchCart(cartId);
  return capped < qty ? `Only ${line.stock} available.` : null;
}

export async function saveCartEmail(email: string) {
  const cartId = await readCartId();
  if (cartId) await repo.setCartEmail(cartId, email);
}

export async function clearCart(cartId: string) {
  await repo.markConverted(cartId);
}
