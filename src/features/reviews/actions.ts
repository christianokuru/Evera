"use server";

import { z } from "zod";
import { getSession } from "@/features/auth/session";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { SKIN_TYPES } from "@/lib/skin";
import * as repo from "./repository";

export type ReviewResult = { ok: true; message: string } | { ok: false; error: string };

const reviewSchema = z.object({
  productId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1, "Choose a star rating.").max(5),
  skinType: z.enum(SKIN_TYPES, { message: "Choose your skin type." }),
  title: z.string().trim().max(80).optional().default(""),
  body: z.string().trim().min(20, "Tell us a little more (at least 20 characters).").max(1500),
});

/** Verified buyers only: the product must be in one of their delivered orders. Moderated before it shows. */
export async function submitReview(input: z.input<typeof reviewSchema>): Promise<ReviewResult> {
  const session = await getSession();
  if (!session?.user.emailVerified) return { ok: false, error: "Please sign in to write a review." };
  try {
    await enforceRateLimit("review", 6, 3600);
  } catch (err) {
    return { ok: false, error: (err as RateLimitError).message };
  }
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your review." };
  const d = parsed.data;
  const orderId = await repo.deliveredOrderFor(session.user.id, session.user.email, d.productId);
  if (!orderId) return { ok: false, error: "Reviews are for verified buyers. You can review this once your order has been delivered." };
  const created = await repo.insertReview({
    productId: d.productId,
    userId: session.user.id,
    orderId,
    authorName: session.user.name.trim().split(/\s+/).map((p, i) => (i === 0 ? p : `${p[0]}.`)).join(" ").slice(0, 40),
    rating: d.rating,
    skinType: d.skinType,
    title: d.title,
    body: d.body,
  });
  if (!created) return { ok: false, error: "You've already reviewed this product. Thank you!" };
  return { ok: true, message: "Thank you. Your review will appear once it's checked." };
}
