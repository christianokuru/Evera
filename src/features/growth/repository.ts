import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import * as s from "@/db/schema";

export async function addSubscriber(email: string, source: string) {
  const rows = await getDb().insert(s.subscriber).values({ email, source }).onConflictDoNothing().returning({ id: s.subscriber.id });
  return rows.length > 0;
}

export async function welcomeCouponCode() {
  const [c] = await getDb().select({ code: s.coupon.code }).from(s.coupon).where(eq(s.coupon.source, "welcome")).limit(1);
  return c?.code ?? null;
}

export async function addStockAlert(email: string, variantId: number) {
  const [v] = await getDb().select({ id: s.productVariant.id }).from(s.productVariant).where(eq(s.productVariant.id, variantId));
  if (!v) return false;
  await getDb().insert(s.stockAlert).values({ email, variantId }).onConflictDoNothing();
  return true;
}

export async function insertQuizResult(v: typeof s.quizResult.$inferInsert) {
  await getDb().insert(s.quizResult).values(v);
}

export async function quizByToken(token: string) {
  const [q] = await getDb().select().from(s.quizResult).where(eq(s.quizResult.token, token));
  return q ?? null;
}
