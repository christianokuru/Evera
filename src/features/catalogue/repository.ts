import "server-only";
import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { escapeLike } from "@/lib/csv";

/**
 * Cached catalogue reads (data tier). Every function is tagged `catalogue`
 * (plus a finer tag) so admin edits and stock changes invalidate them.
 */

export type ProductCard = {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  step: string;
  skinTypes: string[];
  categorySlug: string | null;
  categoryName: string | null;
  concernSlugs: string[];
  featured: boolean;
  image: { url: string; alt: string } | null;
  hoverImage: { url: string; alt: string } | null;
  fromKobo: number;
  compareAtKobo: number | null;
  /** Cheapest active variant (one-tap add when there's a single size). */
  defaultVariantId: number | null;
  variantCount: number;
  totalStock: number;
  rating: { avg: number; count: number };
  sold30d: number;
  isNew: boolean;
  createdAt: Date;
};

export type ProductDetail = ProductCard & {
  description: string;
  keyIngredients: string;
  ingredients: string;
  howToUse: string;
  daysSupply: number;
  seoTitle: string | null;
  seoDescription: string | null;
  images: { id: number; url: string; alt: string }[];
  variants: { id: number; name: string; sku: string; priceKobo: number; compareAtKobo: number | null; stock: number }[];
  concerns: { slug: string; name: string }[];
  pairings: ProductCard[];
  reviews: { id: number; authorName: string; rating: number; skinType: string; title: string; body: string; createdAt: Date }[];
  updatedAt: Date;
};

async function loadCards(ids?: number[]): Promise<ProductCard[]> {
  const db = getDb();
  const where = ids
    ? and(eq(s.product.status, "active"), inArray(s.product.id, ids.length ? ids : [-1]))
    : eq(s.product.status, "active");

  const rows = await db
    .select({
      id: s.product.id,
      slug: s.product.slug,
      name: s.product.name,
      tagline: s.product.tagline,
      step: s.product.step,
      skinTypes: s.product.skinTypes,
      categorySlug: s.category.slug,
      categoryName: s.category.name,
      featured: s.product.featured,
      createdAt: s.product.createdAt,
      isNew: sql<boolean>`${s.product.createdAt} > now() - interval '45 days'`,
      fromKobo: sql<number>`coalesce(min(${s.productVariant.priceKobo}) filter (where ${s.productVariant.active}), 0)`.mapWith(Number),
      compareAtKobo: sql<number | null>`min(${s.productVariant.compareAtKobo}) filter (where ${s.productVariant.active})`,
      totalStock: sql<number>`coalesce(sum(${s.productVariant.stock}) filter (where ${s.productVariant.active}), 0)`.mapWith(Number),
      variantCount: sql<number>`count(${s.productVariant.id}) filter (where ${s.productVariant.active})`.mapWith(Number),
      defaultVariantId: sql<number | null>`(array_agg(${s.productVariant.id} order by ${s.productVariant.priceKobo}, ${s.productVariant.id}) filter (where ${s.productVariant.active}))[1]`,
    })
    .from(s.product)
    .leftJoin(s.category, eq(s.category.id, s.product.categoryId))
    .leftJoin(s.productVariant, eq(s.productVariant.productId, s.product.id))
    .where(where)
    .groupBy(s.product.id, s.category.id);

  if (!rows.length) return [];
  const pids = rows.map((r) => r.id);
  const [images, ratings, concerns, sold] = await Promise.all([
    db
      .select({ productId: s.productImage.productId, url: s.productImage.url, alt: s.productImage.alt })
      .from(s.productImage)
      .where(inArray(s.productImage.productId, pids))
      .orderBy(asc(s.productImage.sort), asc(s.productImage.id)),
    db
      .select({
        productId: s.review.productId,
        avg: sql<number>`avg(${s.review.rating})`.mapWith(Number),
        count: sql<number>`count(*)`.mapWith(Number),
      })
      .from(s.review)
      .where(and(inArray(s.review.productId, pids), eq(s.review.status, "approved")))
      .groupBy(s.review.productId),
    db
      .select({ productId: s.productConcern.productId, slug: s.concern.slug })
      .from(s.productConcern)
      .innerJoin(s.concern, eq(s.concern.id, s.productConcern.concernId))
      .where(inArray(s.productConcern.productId, pids)),
    db
      .select({ productId: s.orderItem.productId, qty: sql<number>`sum(${s.orderItem.qty})`.mapWith(Number) })
      .from(s.orderItem)
      .innerJoin(s.order, eq(s.order.id, s.orderItem.orderId))
      .where(
        and(
          inArray(s.orderItem.productId, pids),
          inArray(s.order.status, ["confirmed", "preparing", "shipped", "delivered"]),
          sql`${s.order.paidAt} > now() - interval '30 days'`,
        ),
      )
      .groupBy(s.orderItem.productId),
  ]);

  return rows.map((r) => {
    const imgs = images.filter((i) => i.productId === r.id);
    const rt = ratings.find((x) => x.productId === r.id);
    return {
      ...r,
      skinTypes: r.skinTypes ?? [],
      compareAtKobo: r.compareAtKobo ? Number(r.compareAtKobo) : null,
      defaultVariantId: r.defaultVariantId ? Number(r.defaultVariantId) : null,
      image: imgs[0] ? { url: imgs[0].url, alt: imgs[0].alt || r.name } : null,
      hoverImage: imgs[1] ? { url: imgs[1].url, alt: imgs[1].alt || r.name } : null,
      concernSlugs: concerns.filter((c) => c.productId === r.id).map((c) => c.slug),
      rating: { avg: rt ? Math.round(rt.avg * 10) / 10 : 0, count: rt?.count ?? 0 },
      sold30d: sold.find((x) => x.productId === r.id)?.qty ?? 0,
    };
  });
}

const STEP_ORDER = ["cleanse", "treat", "moisturise", "protect", "body"];

export async function getAllProductCards(): Promise<ProductCard[]> {
  "use cache";
  cacheTag("catalogue");
  cacheLife("minutes"); // carries stock levels
  const cards = await loadCards();
  return cards.sort(
    (a, b) => Number(b.featured) - Number(a.featured) || STEP_ORDER.indexOf(a.step) - STEP_ORDER.indexOf(b.step) || a.name.localeCompare(b.name),
  );
}

export async function getProductCardsByIds(ids: number[]): Promise<ProductCard[]> {
  const all = await getAllProductCards();
  return ids.map((id) => all.find((c) => c.id === id)).filter((c): c is ProductCard => !!c);
}

/** Product ids matching a free-text search (name, tagline, ingredients, category, concern). */
export async function searchProductIds(q: string): Promise<number[]> {
  "use cache";
  cacheTag("catalogue");
  cacheLife("hours");
  const pattern = `%${escapeLike(q.trim().slice(0, 60))}%`;
  const rows = await getDb()
    .selectDistinct({ id: s.product.id })
    .from(s.product)
    .leftJoin(s.category, eq(s.category.id, s.product.categoryId))
    .leftJoin(s.productConcern, eq(s.productConcern.productId, s.product.id))
    .leftJoin(s.concern, eq(s.concern.id, s.productConcern.concernId))
    .where(
      and(
        eq(s.product.status, "active"),
        or(
          ilike(s.product.name, pattern),
          ilike(s.product.tagline, pattern),
          ilike(s.product.keyIngredients, pattern),
          ilike(s.product.description, pattern),
          ilike(s.product.step, pattern),
          ilike(s.category.name, pattern),
          ilike(s.concern.name, pattern),
        ),
      ),
    );
  return rows.map((r) => r.id);
}

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheTag("catalogue", `product:${slug}`);
  cacheLife("minutes"); // carries stock levels
  const db = getDb();
  const [p] = await db.select().from(s.product).where(and(eq(s.product.slug, slug), eq(s.product.status, "active")));
  if (!p) return null;
  const [card] = await loadCards([p.id]);
  if (!card) return null;
  const [images, variants, concerns, pairIds, reviews] = await Promise.all([
    db.select().from(s.productImage).where(eq(s.productImage.productId, p.id)).orderBy(asc(s.productImage.sort), asc(s.productImage.id)),
    db
      .select()
      .from(s.productVariant)
      .where(and(eq(s.productVariant.productId, p.id), eq(s.productVariant.active, true)))
      .orderBy(asc(s.productVariant.priceKobo), asc(s.productVariant.sort)),
    db
      .select({ slug: s.concern.slug, name: s.concern.name })
      .from(s.productConcern)
      .innerJoin(s.concern, eq(s.concern.id, s.productConcern.concernId))
      .where(eq(s.productConcern.productId, p.id)),
    db.select({ id: s.productPairing.pairedProductId }).from(s.productPairing).where(eq(s.productPairing.productId, p.id)),
    db
      .select({
        id: s.review.id,
        authorName: s.review.authorName,
        rating: s.review.rating,
        skinType: s.review.skinType,
        title: s.review.title,
        body: s.review.body,
        createdAt: s.review.createdAt,
      })
      .from(s.review)
      .where(and(eq(s.review.productId, p.id), eq(s.review.status, "approved")))
      .orderBy(desc(s.review.createdAt))
      .limit(30),
  ]);
  const pairings = pairIds.length ? await loadCards(pairIds.map((x) => x.id)) : [];
  return {
    ...card,
    description: p.description,
    keyIngredients: p.keyIngredients,
    ingredients: p.ingredients,
    howToUse: p.howToUse,
    daysSupply: p.daysSupply,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    updatedAt: p.updatedAt,
    images: images.map((i) => ({ id: i.id, url: i.url, alt: i.alt || p.name })),
    variants: variants.map((v) => ({ id: v.id, name: v.name, sku: v.sku, priceKobo: v.priceKobo, compareAtKobo: v.compareAtKobo, stock: v.stock })),
    concerns,
    pairings,
    reviews,
  };
}

export async function getActiveProductSlugs() {
  "use cache";
  cacheTag("catalogue");
  cacheLife("hours");
  return getDb().select({ slug: s.product.slug, updatedAt: s.product.updatedAt }).from(s.product).where(eq(s.product.status, "active"));
}

export async function getCategories() {
  "use cache";
  cacheTag("catalogue");
  cacheLife("days");
  return getDb().select().from(s.category).orderBy(asc(s.category.sort), asc(s.category.name));
}

export async function getConcerns() {
  "use cache";
  cacheTag("catalogue");
  cacheLife("days");
  return getDb().select().from(s.concern).orderBy(asc(s.concern.sort), asc(s.concern.name));
}

export type BundleCard = {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  imageUrl: string | null;
  priceKobo: number;
  valueKobo: number;
  available: boolean;
  items: { variantId: number; qty: number; productName: string; productSlug: string; size: string; priceKobo: number; stock: number; imageUrl: string | null }[];
};

export async function getBundles(): Promise<BundleCard[]> {
  "use cache";
  cacheTag("catalogue", "bundles");
  cacheLife("minutes"); // carries stock levels
  const db = getDb();
  const bundles = await db.select().from(s.bundle).where(eq(s.bundle.active, true)).orderBy(asc(s.bundle.sort), asc(s.bundle.id));
  if (!bundles.length) return [];
  const items = await db
    .select({
      bundleId: s.bundleItem.bundleId,
      variantId: s.bundleItem.variantId,
      qty: s.bundleItem.qty,
      productName: s.product.name,
      productSlug: s.product.slug,
      productStatus: s.product.status,
      size: s.productVariant.name,
      priceKobo: s.productVariant.priceKobo,
      stock: s.productVariant.stock,
      active: s.productVariant.active,
      imageUrl: sql<string | null>`(select url from product_image pi where pi.product_id = ${s.product.id} order by pi.sort, pi.id limit 1)`,
    })
    .from(s.bundleItem)
    .innerJoin(s.productVariant, eq(s.productVariant.id, s.bundleItem.variantId))
    .innerJoin(s.product, eq(s.product.id, s.productVariant.productId))
    .where(inArray(s.bundleItem.bundleId, bundles.map((b) => b.id)))
    .orderBy(asc(s.bundleItem.id));
  return bundles.map((b) => {
    const its = items.filter((i) => i.bundleId === b.id);
    return {
      id: b.id,
      slug: b.slug,
      name: b.name,
      tagline: b.tagline,
      description: b.description,
      imageUrl: b.imageUrl,
      priceKobo: b.priceKobo,
      valueKobo: its.reduce((sum, i) => sum + i.priceKobo * i.qty, 0),
      available: its.length > 0 && its.every((i) => i.active && i.productStatus === "active" && i.stock >= i.qty),
      items: its.map(({ variantId, qty, productName, productSlug, size, priceKobo, stock, imageUrl }) => ({
        variantId,
        qty,
        productName,
        productSlug,
        size,
        priceKobo,
        stock,
        imageUrl,
      })),
    };
  });
}

export async function getZones() {
  "use cache";
  cacheTag("catalogue", "zones");
  cacheLife("days");
  return getDb().select().from(s.shippingZone).where(eq(s.shippingZone.active, true)).orderBy(asc(s.shippingZone.sort), asc(s.shippingZone.id));
}

export type StoreSettings = { whatsappNumber: string | null; bannerDesktop: string | null; bannerMobile: string | null };

export async function getSettings(): Promise<StoreSettings> {
  "use cache";
  cacheTag("settings");
  cacheLife("days");
  const [row] = await getDb().select().from(s.storeSettings).where(eq(s.storeSettings.id, 1));
  return { whatsappNumber: row?.whatsappNumber ?? null, bannerDesktop: row?.bannerDesktop ?? null, bannerMobile: row?.bannerMobile ?? null };
}
