"use server";

import { z } from "zod";
import { getSession } from "@/features/auth/session";
import { upsertProfile } from "@/features/account/repository";
import { getAllProductCards } from "@/features/catalogue/repository";
import { randomToken } from "@/lib/crypto";
import { appUrl, emails } from "@/lib/email";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { SKIN_TYPES } from "@/lib/skin";
import { emailSchema } from "@/lib/validation";
import { QUIZ, recommend } from "./quiz";
import * as repo from "./repository";

export type GrowthResult = { ok: true; message: string; redirect?: string } | { ok: false; error: string };

function fail(err: unknown): GrowthResult {
  if (err instanceof RateLimitError) return { ok: false, error: err.message };
  if (err instanceof z.ZodError) return { ok: false, error: err.issues[0]?.message ?? "Check your details." };
  console.warn("[growth]", err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/** Newsletter: saves the email and sends the welcome code (once per email). */
export async function subscribe(emailRaw: string): Promise<GrowthResult> {
  try {
    await enforceRateLimit("newsletter", 5, 600);
    const email = emailSchema.parse(emailRaw);
    const isNew = await repo.addSubscriber(email, "newsletter");
    const code = await repo.welcomeCouponCode();
    if (isNew && code) await emails.welcome(email, code);
    return { ok: true, message: isNew ? "Welcome. Your 10% code is on its way to your inbox." : "You're already on the list. Thank you." };
  } catch (err) {
    return fail(err);
  }
}

/** Back-in-stock email alert for a sold-out size. */
export async function notifyMe(emailRaw: string, variantId: number): Promise<GrowthResult> {
  try {
    await enforceRateLimit("stock-alert", 10, 600);
    const email = emailSchema.parse(emailRaw);
    const ok = await repo.addStockAlert(email, z.coerce.number().int().positive().parse(variantId));
    return ok ? { ok: true, message: "We'll email you the moment it's back." } : { ok: false, error: "That item no longer exists." };
  } catch (err) {
    return fail(err);
  }
}

const quizSchema = z.object({
  skin: z.enum(SKIN_TYPES),
  concerns: z.array(z.enum(QUIZ[1].options.map((o) => o.value) as [string, ...string[]])).min(1, "Choose at least one concern.").max(2),
  sun: z.enum(["daily", "sometimes", "never"]),
  routine: z.enum(["essential", "full"]),
  email: z.union([z.literal(""), emailSchema]).optional(),
});

/** Save quiz answers + recommendations; returns the results URL. */
export async function submitQuiz(input: z.input<typeof quizSchema>): Promise<GrowthResult> {
  try {
    await enforceRateLimit("quiz", 10, 600);
    const d = quizSchema.parse(input);
    const session = await getSession();
    const products = await getAllProductCards();
    const productIds = recommend(products, { skin: d.skin, concerns: d.concerns, sun: d.sun, routine: d.routine });
    const token = randomToken(12);
    const email = d.email || (session?.user.emailVerified ? session.user.email : null) || null;
    await repo.insertQuizResult({
      token,
      userId: session?.user.emailVerified ? session.user.id : null,
      email,
      answers: { skin: d.skin, concerns: d.concerns, sun: d.sun, routine: d.routine },
      productIds,
    });
    if (session?.user.emailVerified) await upsertProfile(session.user.id, { skinType: d.skin, concerns: d.concerns });
    const url = `/quiz/results/${token}`;
    if (d.email) {
      const isNew = await repo.addSubscriber(d.email, "quiz");
      await emails.quizResults(d.email, `${appUrl()}${url}`);
      const code = await repo.welcomeCouponCode();
      if (isNew && code) await emails.welcome(d.email, code);
    }
    return { ok: true, message: "Your ritual is ready", redirect: url };
  } catch (err) {
    return fail(err);
  }
}
