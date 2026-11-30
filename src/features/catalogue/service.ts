import "server-only";
import { isSkinType } from "@/lib/skin";
import { SORTS, type Sort } from "./sorts";
import {
  getAllProductCards,
  getBundles,
  getCategories,
  getConcerns,
  getZones,
  searchProductIds,
  type ProductCard,
} from "./repository";

export { SORTS, type Sort } from "./sorts";

export type ShopFilter = {
  category?: string;
  concern?: string;
  skin?: string;
  step?: string;
  q?: string;
  sort?: string;
  priceMax?: number;
};

export function parseSort(v: string | undefined): Sort {
  return v && v in SORTS ? (v as Sort) : "featured";
}

/** Filter + sort the active catalogue. Unknown filter values are ignored, never errors. */
export async function listProducts(filter: ShopFilter): Promise<ProductCard[]> {
  let cards = await getAllProductCards();
  if (filter.category) cards = cards.filter((c) => c.categorySlug === filter.category);
  if (filter.concern) cards = cards.filter((c) => c.concernSlugs.includes(filter.concern!));
  if (filter.skin && isSkinType(filter.skin)) cards = cards.filter((c) => c.skinTypes.length === 0 || c.skinTypes.includes(filter.skin!));
  if (filter.step) cards = cards.filter((c) => c.step === filter.step);
  if (filter.priceMax && filter.priceMax > 0) cards = cards.filter((c) => c.fromKobo <= filter.priceMax!);
  const q = filter.q?.trim();
  if (q) {
    const ids = new Set(await searchProductIds(q.toLowerCase()));
    cards = cards.filter((c) => ids.has(c.id));
  }
  const sorted = [...cards];
  switch (parseSort(filter.sort)) {
    case "price-asc":
      return sorted.sort((a, b) => a.fromKobo - b.fromKobo);
    case "price-desc":
      return sorted.sort((a, b) => b.fromKobo - a.fromKobo);
    case "rating":
      return sorted.sort((a, b) => b.rating.avg - a.rating.avg || b.rating.count - a.rating.count);
    case "new":
      return sorted.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    case "bestsellers":
      return sorted.sort((a, b) => b.sold30d - a.sold30d || b.rating.count - a.rating.count);
    default:
      return sorted;
  }
}

export async function getBundle(slug: string) {
  return (await getBundles()).find((b) => b.slug === slug) ?? null;
}

export async function getCategory(slug: string) {
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}

export async function getConcern(slug: string) {
  return (await getConcerns()).find((c) => c.slug === slug) ?? null;
}

/** Lowest free-delivery threshold among zones (announcement bar + cart progress). */
export async function getFreeDeliveryFrom() {
  const zones = await getZones();
  const t = zones.map((z) => z.freeOverKobo).filter((x): x is number => !!x);
  return t.length ? Math.min(...t) : null;
}

/** Low-stock urgency threshold shown on cards and product pages. */
export const LOW_STOCK = 5;
