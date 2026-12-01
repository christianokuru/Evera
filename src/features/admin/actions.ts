"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requireAdmin } from "@/features/auth/session";
import { changeOrderStatus, notifyBackInStock } from "@/features/checkout/service";
import { randomCode } from "@/lib/crypto";
import { formatNaira } from "@/lib/money";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/order-status";
import { SKIN_TYPES, STEPS } from "@/lib/skin";
import { isOwnImageUrl } from "@/lib/site";
import { deleteImage } from "@/lib/storage";
import { normalizeWhatsapp } from "@/lib/validation";

/**
 * Admin mutations. Every action starts with requireAdmin() (404 for anyone else),
 * validates with Zod, and reuses the same server rules as the storefront.
 */

export type AdminResult = { ok: true; message?: string; id?: number } | { ok: false; error: string };

const ok = (message?: string, id?: number): AdminResult => ({ ok: true, message, id });
const fail = (error: string): AdminResult => ({ ok: false, error });

function zodFail(err: unknown): AdminResult {
  if (err instanceof z.ZodError) return fail(err.issues[0]?.message ?? "Check the form.");
  // Drizzle wraps the Postgres error, so look at the cause too.
  const pg = (err as { cause?: { code?: string; constraint?: string } })?.cause ?? (err as { code?: string; constraint?: string });
  const msg = err instanceof Error ? `${err.message} ${(err.cause as Error | undefined)?.message ?? ""}` : "";
  if (pg?.code === "23505" || /duplicate key|unique/i.test(msg)) {
    const c = pg?.constraint ?? msg;
    if (/sku/i.test(c)) return fail("That SKU is already used by another size. Give this size its own SKU.");
    if (/slug/i.test(c)) return fail("That URL slug is already used. Change it to something unique.");
    if (/code/i.test(c)) return fail("That code already exists.");
    return fail("That slug, SKU or code is already in use.");
  }
  console.warn("[admin]", err);
  return fail("Something went wrong. Please try again.");
}

/** Catalogue changed: refresh cached pages now (read-your-own-writes) and the admin view. */
function bust() {
  updateTag("catalogue");
  refresh();
}

const id = z.coerce.number().int().positive();

/* ───────────── Orders ───────────── */

export async function updateOrderStatus(orderId: number, to: OrderStatus, tracking?: string | null, note?: string | null): Promise<AdminResult> {
  const session = await requireAdmin();
  try {
    const res = await changeOrderStatus(id.parse(orderId), z.enum(ORDER_STATUSES).parse(to), {
      tracking: tracking ? String(tracking).slice(0, 120) : null,
      note: note ? String(note).slice(0, 300) : null,
      actor: session.user.email,
    });
    refresh();
    return res.ok ? ok(res.changed ? "Status updated" : "No change") : fail(res.error);
  } catch (err) {
    return zodFail(err);
  }
}

/** Bulk update reuses the exact single-order rules (state machine, restocks, emails). */
export async function bulkUpdateStatus(orderIds: number[], to: "preparing" | "delivered"): Promise<AdminResult> {
  const session = await requireAdmin();
  try {
    const ids = z.array(id).min(1).max(100).parse(orderIds);
    const target = z.enum(["preparing", "delivered"]).parse(to);
    let done = 0;
    const errors: string[] = [];
    for (const oid of ids) {
      const res = await changeOrderStatus(oid, target, { actor: session.user.email });
      if (res.ok) done++;
      else errors.push(res.error);
    }
    refresh();
    if (!done) return fail(errors[0] ?? "No orders could be updated.");
    return ok(`${done} order${done === 1 ? "" : "s"} updated${errors.length ? `, ${errors.length} skipped` : ""}`);
  } catch (err) {
    return zodFail(err);
  }
}

/* ───────────── Products ───────────── */

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug: lowercase letters, numbers and dashes.").max(80);
const naira = z.coerce.number().positive("Price must be above ₦0.").max(10_000_000);

const productSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(2, "Enter a name.").max(80),
  slug,
  tagline: z.string().trim().max(160).default(""),
  description: z.string().trim().max(3000).default(""),
  keyIngredients: z.string().trim().max(300).default(""),
  ingredients: z.string().trim().max(3000).default(""),
  howToUse: z.string().trim().max(1000).default(""),
  skinTypes: z.array(z.enum(SKIN_TYPES)).max(5),
  step: z.enum(STEPS),
  categoryId: id.nullable(),
  status: z.enum(["draft", "active", "archived"]),
  featured: z.boolean(),
  daysSupply: z.coerce.number().int().min(7).max(365),
  seoTitle: z.string().trim().max(70).nullable().optional(),
  seoDescription: z.string().trim().max(160).nullable().optional(),
  concernIds: z.array(id).max(20),
  variants: z
    .array(
      z.object({
        id: id.optional(),
        name: z.string().trim().min(1, "Every size needs a name, like 30 ml.").max(40),
        sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,48}$/, "SKU: 3–48 letters, numbers or dashes."),
        priceNaira: naira,
        compareAtNaira: z.coerce.number().nonnegative().nullable().optional(),
        stock: z.coerce.number().int().min(0).max(100_000),
        active: z.boolean(),
      }),
    )
    .min(1, "Add at least one size."),
});

export async function saveProduct(input: z.input<typeof productSchema>): Promise<AdminResult> {
  await requireAdmin();
  try {
    const d = productSchema.parse(input);
    for (const v of d.variants) if (v.compareAtNaira && v.compareAtNaira <= v.priceNaira) return fail(`"Was" price for ${v.name} must be higher than the price.`);
    const restocked: number[] = [];
    const pid = await getDb().transaction(async (tx) => {
      const values = {
        name: d.name,
        slug: d.slug,
        tagline: d.tagline,
        description: d.description,
        keyIngredients: d.keyIngredients,
        ingredients: d.ingredients,
        howToUse: d.howToUse,
        skinTypes: d.skinTypes,
        step: d.step,
        categoryId: d.categoryId,
        status: d.status,
        featured: d.featured,
        daysSupply: d.daysSupply,
        seoTitle: d.seoTitle || null,
        seoDescription: d.seoDescription || null,
      };
      let productId: number;
      if (d.id) {
        await tx.update(s.product).set(values).where(eq(s.product.id, d.id));
        productId = d.id;
      } else {
        productId = (await tx.insert(s.product).values(values).returning({ id: s.product.id }))[0].id;
      }
      const existing = await tx.select().from(s.productVariant).where(eq(s.productVariant.productId, productId));
      const keep = d.variants.filter((v) => v.id).map((v) => v.id!);
      // Sizes removed from the form are deactivated (orders and rituals may reference them).
      const removed = existing.filter((e) => !keep.includes(e.id)).map((e) => e.id);
      if (removed.length) await tx.update(s.productVariant).set({ active: false }).where(inArray(s.productVariant.id, removed));
      for (const [i, v] of d.variants.entries()) {
        const row = {
          productId,
          name: v.name,
          sku: v.sku,
          priceKobo: Math.round(v.priceNaira * 100),
          compareAtKobo: v.compareAtNaira ? Math.round(v.compareAtNaira * 100) : null,
          stock: v.stock,
          sort: i,
          active: v.active,
        };
        const prev = existing.find((e) => e.id === v.id);
        if (prev) {
          await tx.update(s.productVariant).set(row).where(and(eq(s.productVariant.id, prev.id), eq(s.productVariant.productId, productId)));
          if (prev.stock === 0 && v.stock > 0) restocked.push(prev.id);
        } else await tx.insert(s.productVariant).values(row);
      }
      await tx.delete(s.productConcern).where(eq(s.productConcern.productId, productId));
      if (d.concernIds.length) await tx.insert(s.productConcern).values(d.concernIds.map((concernId) => ({ productId, concernId }))).onConflictDoNothing();
      return productId;
    });
    await notifyBackInStock(restocked).catch(() => 0);
    bust();
    return ok("Product saved", pid);
  } catch (err) {
    return zodFail(err);
  }
}

/** Inline stock edit from the products table. */
export async function setVariantStock(variantId: number, stock: number): Promise<AdminResult> {
  await requireAdmin();
  try {
    const vid = id.parse(variantId);
    const value = z.coerce.number().int().min(0, "Stock can't be negative.").max(100_000).parse(stock);
    const db = getDb();
    const [prev] = await db.select({ stock: s.productVariant.stock }).from(s.productVariant).where(eq(s.productVariant.id, vid));
    if (!prev) return fail("Size not found.");
    await db.update(s.productVariant).set({ stock: value }).where(eq(s.productVariant.id, vid));
    if (prev.stock === 0 && value > 0) await notifyBackInStock([vid]).catch(() => 0);
    bust();
    return ok(`Stock set to ${value}`);
  } catch (err) {
    return zodFail(err);
  }
}

/** Draft copy with a new slug + SKUs and zero stock. */
export async function duplicateProduct(productId: number): Promise<AdminResult> {
  await requireAdmin();
  try {
    const pid = id.parse(productId);
    const db = getDb();
    const [p] = await db.select().from(s.product).where(eq(s.product.id, pid));
    if (!p) return fail("Product not found.");
    const suffix = randomCode(4).toLowerCase();
    const newId = await db.transaction(async (tx) => {
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = p;
      void _id;
      void _c;
      void _u;
      const [copy] = await tx
        .insert(s.product)
        .values({ ...rest, name: `${p.name} (copy)`, slug: `${p.slug}-copy-${suffix}`.slice(0, 80), status: "draft", featured: false })
        .returning({ id: s.product.id });
      const variants = await tx.select().from(s.productVariant).where(eq(s.productVariant.productId, pid));
      if (variants.length)
        await tx.insert(s.productVariant).values(
          variants.map((v) => ({ productId: copy.id, name: v.name, sku: `${v.sku}-C${suffix}`.toUpperCase().slice(0, 48), priceKobo: v.priceKobo, compareAtKobo: v.compareAtKobo, stock: 0, sort: v.sort, active: v.active })),
        );
      const images = await tx.select().from(s.productImage).where(eq(s.productImage.productId, pid));
      if (images.length) await tx.insert(s.productImage).values(images.map((i) => ({ productId: copy.id, url: i.url, alt: i.alt, sort: i.sort })));
      const con = await tx.select().from(s.productConcern).where(eq(s.productConcern.productId, pid));
      if (con.length) await tx.insert(s.productConcern).values(con.map((c) => ({ productId: copy.id, concernId: c.concernId })));
      return copy.id;
    });
    bust();
    return ok("Draft copy created", newId);
  } catch (err) {
    return zodFail(err);
  }
}

export async function setProductStatus(productId: number, status: "draft" | "active" | "archived"): Promise<AdminResult> {
  await requireAdmin();
  try {
    await getDb()
      .update(s.product)
      .set({ status: z.enum(["draft", "active", "archived"]).parse(status) })
      .where(eq(s.product.id, id.parse(productId)));
    bust();
    return ok(status === "archived" ? "Product archived" : status === "active" ? "Product is live" : "Moved to drafts");
  } catch (err) {
    return zodFail(err);
  }
}

export async function reorderImages(productId: number, imageIds: number[]): Promise<AdminResult> {
  await requireAdmin();
  try {
    const pid = id.parse(productId);
    const ids = z.array(id).max(30).parse(imageIds);
    await getDb().transaction(async (tx) => {
      for (const [i, iid] of ids.entries()) await tx.update(s.productImage).set({ sort: i }).where(and(eq(s.productImage.id, iid), eq(s.productImage.productId, pid)));
    });
    bust();
    return ok("Image order saved");
  } catch (err) {
    return zodFail(err);
  }
}

export async function updateImageAlt(imageId: number, alt: string): Promise<AdminResult> {
  await requireAdmin();
  try {
    await getDb().update(s.productImage).set({ alt: z.string().trim().max(160).parse(alt) }).where(eq(s.productImage.id, id.parse(imageId)));
    bust();
    return ok("Alt text saved");
  } catch (err) {
    return zodFail(err);
  }
}

export async function removeImage(imageId: number): Promise<AdminResult> {
  await requireAdmin();
  try {
    const db = getDb();
    const [img] = await db.delete(s.productImage).where(eq(s.productImage.id, id.parse(imageId))).returning();
    if (img) {
      // Only delete the file when no other product or ritual still uses it.
      const others = await db.$count(s.productImage, eq(s.productImage.url, img.url));
      const rituals = await db.$count(s.bundle, eq(s.bundle.imageUrl, img.url));
      if (!others && !rituals) await deleteImage(img.url).catch(() => undefined);
    }
    bust();
    return ok("Image removed");
  } catch (err) {
    return zodFail(err);
  }
}

/* ───────────── Categories / concerns ───────────── */

const categorySchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(2).max(40),
  slug,
  description: z.string().trim().max(300).default(""),
  sort: z.coerce.number().int().min(0).max(999).default(0),
});

export async function saveCategory(input: z.input<typeof categorySchema>): Promise<AdminResult> {
  await requireAdmin();
  try {
    const d = categorySchema.parse(input);
    const db = getDb();
    if (d.id) await db.update(s.category).set(d).where(eq(s.category.id, d.id));
    else await db.insert(s.category).values(d);
    bust();
    return ok("Category saved");
  } catch (err) {
    return zodFail(err);
  }
}

export async function deleteCategory(categoryId: number): Promise<AdminResult> {
  await requireAdmin();
  try {
    await getDb().delete(s.category).where(eq(s.category.id, id.parse(categoryId)));
    bust();
    return ok("Category deleted. Its products are now uncategorised.");
  } catch (err) {
    return zodFail(err);
  }
}

const concernSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(2).max(60),
  slug,
  blurb: z.string().trim().max(300).default(""),
  imageUrl: z.string().trim().max(300).nullable().optional(),
  sort: z.coerce.number().int().min(0).max(999).default(0),
});

export async function saveConcern(input: z.input<typeof concernSchema>): Promise<AdminResult> {
  await requireAdmin();
  try {
    const d = concernSchema.parse(input);
    if (d.imageUrl && !isOwnImageUrl(d.imageUrl)) return fail("Use an image uploaded to the store.");
    const db = getDb();
    const values = { ...d, imageUrl: d.imageUrl || null };
    if (d.id) await db.update(s.concern).set(values).where(eq(s.concern.id, d.id));
    else await db.insert(s.concern).values(values);
    bust();
    return ok("Concern saved");
  } catch (err) {
    return zodFail(err);
  }
}

/* ───────────── Rituals (bundles) ───────────── */

const bundleSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(2).max(60),
  slug,
  tagline: z.string().trim().max(160).default(""),
  description: z.string().trim().max(600).default(""),
  imageUrl: z.string().trim().nullable().optional(),
  priceNaira: naira,
  active: z.boolean(),
  items: z.array(z.object({ variantId: id, qty: z.coerce.number().int().min(1).max(10) })).min(2, "A ritual needs at least 2 products."),
});

export async function saveBundle(input: z.input<typeof bundleSchema>): Promise<AdminResult> {
  await requireAdmin();
  try {
    const d = bundleSchema.parse(input);
    if (d.imageUrl && !isOwnImageUrl(d.imageUrl)) return fail("Use an image uploaded to the store.");
    const db = getDb();
    const variants = await db.select().from(s.productVariant).where(inArray(s.productVariant.id, d.items.map((i) => i.variantId)));
    const value = d.items.reduce((sum, i) => sum + (variants.find((v) => v.id === i.variantId)?.priceKobo ?? 0) * i.qty, 0);
    const price = Math.round(d.priceNaira * 100);
    if (price >= value) return fail(`The ritual price must be below the products' total (${formatNaira(value)}).`);
    const bid = await db.transaction(async (tx) => {
      const values = { name: d.name, slug: d.slug, tagline: d.tagline, description: d.description, imageUrl: d.imageUrl || null, priceKobo: price, active: d.active };
      let bundleId = d.id;
      if (bundleId) await tx.update(s.bundle).set(values).where(eq(s.bundle.id, bundleId));
      else bundleId = (await tx.insert(s.bundle).values(values).returning({ id: s.bundle.id }))[0].id;
      await tx.delete(s.bundleItem).where(eq(s.bundleItem.bundleId, bundleId));
      await tx.insert(s.bundleItem).values(d.items.map((i) => ({ bundleId: bundleId!, variantId: i.variantId, qty: i.qty })));
      return bundleId;
    });
    bust();
    return ok("Ritual saved", bid);
  } catch (err) {
    return zodFail(err);
  }
}

/* ───────────── Coupons ───────────── */

const couponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/, "Code: 3–30 letters, numbers or dashes."),
  kind: z.enum(["percent", "fixed"]),
  value: z.coerce.number().positive("Enter a discount above 0."),
  minSubtotalNaira: z.coerce.number().min(0).max(10_000_000).default(0),
  maxUses: z.coerce.number().int().positive().nullable().optional(),
  endsAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  influencer: z.string().trim().max(60).nullable().optional(),
});

export async function createCoupon(input: z.input<typeof couponSchema>): Promise<AdminResult> {
  await requireAdmin();
  try {
    const d = couponSchema.parse(input);
    if (d.kind === "percent" && (d.value < 1 || d.value > 100 || !Number.isInteger(d.value))) return fail("Percent must be a whole number from 1 to 100.");
    await getDb()
      .insert(s.coupon)
      .values({
        code: d.code,
        kind: d.kind,
        value: d.kind === "percent" ? d.value : Math.round(d.value * 100),
        minSubtotalKobo: Math.round(d.minSubtotalNaira * 100),
        maxUses: d.maxUses ?? null,
        endsAt: d.endsAt ? new Date(`${d.endsAt}T23:59:59+01:00`) : null,
        influencer: d.influencer || null,
        source: d.influencer ? "influencer" : "manual",
      });
    refresh();
    return ok(`Coupon ${d.code} created`);
  } catch (err) {
    return zodFail(err);
  }
}

export async function toggleCoupon(couponId: number, active: boolean): Promise<AdminResult> {
  await requireAdmin();
  try {
    await getDb().update(s.coupon).set({ active: z.boolean().parse(active) }).where(eq(s.coupon.id, id.parse(couponId)));
    refresh();
    return ok(active ? "Coupon enabled" : "Coupon disabled");
  } catch (err) {
    return zodFail(err);
  }
}

/* ───────────── Reviews ───────────── */

export async function moderateReview(reviewId: number, status: "approved" | "rejected"): Promise<AdminResult> {
  await requireAdmin();
  try {
    const [r] = await getDb()
      .update(s.review)
      .set({ status: z.enum(["approved", "rejected"]).parse(status) })
      .where(eq(s.review.id, id.parse(reviewId)))
      .returning({ productId: s.review.productId });
    if (!r) return fail("Review not found.");
    bust();
    return ok(status === "approved" ? "Review published" : "Review hidden");
  } catch (err) {
    return zodFail(err);
  }
}

/* ───────────── Delivery zones ───────────── */

const zoneSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(2).max(60),
  areas: z.string().trim().max(500).default(""),
  feeNaira: z.coerce.number().min(0).max(1_000_000),
  freeOverNaira: z.coerce.number().min(0).max(10_000_000).nullable().optional(),
  etaText: z.string().trim().max(40).default(""),
  active: z.boolean(),
});

export async function saveZone(input: z.input<typeof zoneSchema>): Promise<AdminResult> {
  await requireAdmin();
  try {
    const d = zoneSchema.parse(input);
    const values = {
      name: d.name,
      areas: d.areas,
      feeKobo: Math.round(d.feeNaira * 100),
      freeOverKobo: d.freeOverNaira ? Math.round(d.freeOverNaira * 100) : null,
      etaText: d.etaText,
      active: d.active,
    };
    const db = getDb();
    if (d.id) await db.update(s.shippingZone).set(values).where(eq(s.shippingZone.id, d.id));
    else await db.insert(s.shippingZone).values({ ...values, sort: 99 });
    bust();
    return ok("Delivery area saved");
  } catch (err) {
    return zodFail(err);
  }
}

/* ───────────── Settings ───────────── */

const settingsSchema = z.object({
  whatsappNumber: z.string().trim().max(20),
  bannerDesktop: z.string().trim().max(140),
  bannerMobile: z.string().trim().max(80),
});

export async function saveSettings(input: z.input<typeof settingsSchema>): Promise<AdminResult> {
  await requireAdmin();
  try {
    const d = settingsSchema.parse(input);
    let wa: string | null = null;
    if (d.whatsappNumber) {
      wa = normalizeWhatsapp(d.whatsappNumber);
      if (!wa) return fail("Enter a valid WhatsApp number, e.g. 0803 123 4567 or +234 803 123 4567.");
    }
    const values = { whatsappNumber: wa, bannerDesktop: d.bannerDesktop || null, bannerMobile: d.bannerMobile || null };
    await getDb()
      .insert(s.storeSettings)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({ target: s.storeSettings.id, set: { ...values, updatedAt: sql`now()` } });
    updateTag("settings");
    refresh();
    return ok("Settings saved");
  } catch (err) {
    return zodFail(err);
  }
}
