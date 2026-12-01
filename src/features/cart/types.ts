/** Cart types and pure helpers, safe to use in client components. */

type LineBase = {
  itemId: number;
  name: string;
  size: string;
  imageUrl: string | null;
  unitKobo: number;
  compareAtKobo: number | null;
  qty: number;
  stock: number;
  /** Product/ritual is on sale right now (ignoring quantity). */
  sellable: boolean;
  /** Sellable and enough stock for `qty`. */
  available: boolean;
};

export type CartLine =
  | (LineBase & { kind: "variant"; variantId: number; productId: number; productSlug: string })
  | (LineBase & { kind: "bundle"; bundleId: number; bundleSlug: string; parts: { variantId: number; qty: number }[] });

export const MAX_LINE_QTY = 10;

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);
export const cartSubtotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.unitKobo * l.qty, 0);
export const lineHref = (l: CartLine) => (l.kind === "variant" ? `/product/${l.productSlug}` : `/rituals/${l.bundleSlug}`);
/** Highest quantity the customer may choose for a line. */
export const lineMax = (l: CartLine) => Math.min(MAX_LINE_QTY, Math.max(l.stock, 1));

/** A server copy of the bag and when it was read (server clock), so an older copy never overwrites a newer one. */
export type BagSnapshot = { lines: CartLine[]; at: number };

export type CartActionResult = ({ ok: true; message?: string } & BagSnapshot) | { ok: false; error: string; lines?: CartLine[]; at?: number };
