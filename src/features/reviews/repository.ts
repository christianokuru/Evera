import "server-only";
import { and, desc, eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import * as s from "@/db/schema";

/** A delivered order with this product, placed by this user or with their email. */
export async function deliveredOrderFor(userId: string, email: string, productId: number) {
  const [row] = await getDb()
    .select({ orderId: s.order.id })
    .from(s.order)
    .innerJoin(s.orderItem, eq(s.orderItem.orderId, s.order.id))
    .where(
      and(
        or(eq(s.order.userId, userId), eq(s.order.email, email.toLowerCase())),
        eq(s.order.status, "delivered"),
        eq(s.orderItem.productId, productId),
      ),
    )
    .orderBy(desc(s.order.createdAt))
    .limit(1);
  return row?.orderId ?? null;
}

export async function insertReview(v: typeof s.review.$inferInsert) {
  const rows = await getDb().insert(s.review).values(v).onConflictDoNothing().returning({ id: s.review.id });
  return rows.length > 0;
}

export async function productSlug(productId: number) {
  const [p] = await getDb().select({ slug: s.product.slug }).from(s.product).where(and(eq(s.product.id, productId), eq(s.product.status, "active")));
  return p?.slug ?? null;
}

export async function pendingCount() {
  return getDb().$count(s.review, eq(s.review.status, "pending"));
}

export async function listForAdmin(status: "pending" | "approved" | "rejected") {
  return getDb()
    .select({ id: s.review.id, rating: s.review.rating, title: s.review.title, body: s.review.body, skinType: s.review.skinType, authorName: s.review.authorName, createdAt: s.review.createdAt, status: s.review.status, productName: s.product.name, productSlug: s.product.slug })
    .from(s.review)
    .innerJoin(s.product, eq(s.product.id, s.review.productId))
    .where(eq(s.review.status, status))
    .orderBy(desc(s.review.createdAt))
    .limit(200);
}

export async function setStatus(id: number, status: "approved" | "rejected") {
  const [r] = await getDb().update(s.review).set({ status }).where(eq(s.review.id, id)).returning({ productId: s.review.productId });
  if (!r) return null;
  const [p] = await getDb().select({ slug: s.product.slug }).from(s.product).where(eq(s.product.id, r.productId));
  return p?.slug ?? null;
}

export async function hasReviewed(userId: string, productId: number) {
  const [r] = await getDb().select({ id: s.review.id }).from(s.review).where(and(eq(s.review.userId, userId), eq(s.review.productId, productId)));
  return !!r;
}

