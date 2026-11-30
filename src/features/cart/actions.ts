"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getSession } from "@/features/auth/session";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { qtySchema } from "@/lib/validation";
import { addItems, CartError, setQty } from "./service";

export type CartActionResult = { ok: true; message?: string; count?: number } | { ok: false; error: string };

const addSchema = z
  .array(
    z.union([
      z.object({ variantId: z.coerce.number().int().positive(), qty: qtySchema }),
      z.object({ bundleId: z.coerce.number().int().positive(), qty: qtySchema }),
    ]),
  )
  .min(1)
  .max(10);

function fail(err: unknown): CartActionResult {
  if (err instanceof RateLimitError || err instanceof CartError) return { ok: false, error: err.message };
  console.warn("[cart]", err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function addToBag(items: { variantId?: number; bundleId?: number; qty: number }[]): Promise<CartActionResult> {
  try {
    await enforceRateLimit("cart", 60, 60);
    const parsed = addSchema.safeParse(items);
    if (!parsed.success) return { ok: false, error: "Choose a size first." };
    const session = await getSession();
    const { count, capped } = await addItems(parsed.data, { userId: session?.user.id, email: session?.user.email });
    refresh();
    return { ok: true, message: capped ? "Added. We've capped it at what's available." : "Added to your bag", count };
  } catch (err) {
    return fail(err);
  }
}

export async function setBagQty(itemId: number, qty: number): Promise<CartActionResult> {
  try {
    await enforceRateLimit("cart", 60, 60);
    const id = z.coerce.number().int().positive().parse(itemId);
    const q = z.coerce.number().int().min(0).max(10).parse(qty);
    const note = await setQty(id, q);
    refresh();
    return { ok: true, message: note ?? undefined };
  } catch (err) {
    return fail(err);
  }
}
