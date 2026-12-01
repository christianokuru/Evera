"use server";

import { z } from "zod";
import { getSession } from "@/features/auth/session";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { qtySchema } from "@/lib/validation";
import { addItems, CartError, getCurrentCartLines, setQty } from "./service";
import type { CartActionResult } from "./types";

const addSchema = z
  .array(
    z.union([
      z.object({ variantId: z.coerce.number().int().positive(), qty: qtySchema }),
      z.object({ bundleId: z.coerce.number().int().positive(), qty: qtySchema }),
    ]),
  )
  .min(1)
  .max(10);

/** On failure, also send the bag as it really is so the screen can correct itself. */
async function fail(err: unknown): Promise<CartActionResult> {
  const lines = await getCurrentCartLines().catch(() => undefined);
  const at = Date.now();
  if (err instanceof RateLimitError || err instanceof CartError) return { ok: false, error: err.message, lines, at };
  console.warn("[cart]", err);
  return { ok: false, error: "Something went wrong. Please try again.", lines, at };
}

// No refresh(): the bag updates itself in the browser from the lines returned here,
// so a tap never waits for the whole page to be rebuilt.

export async function addToBag(items: { variantId?: number; bundleId?: number; qty: number }[]): Promise<CartActionResult> {
  try {
    await enforceRateLimit("cart", 60, 60);
    const parsed = addSchema.safeParse(items);
    if (!parsed.success) return { ok: false, error: "Choose a size first." };
    const session = await getSession();
    const { lines, capped } = await addItems(parsed.data, { userId: session?.user.id, email: session?.user.email });
    return { ok: true, lines, at: Date.now(), message: capped ? "Added. We've capped it at what's available." : undefined };
  } catch (err) {
    return await fail(err);
  }
}

export async function setBagQty(itemId: number, qty: number): Promise<CartActionResult> {
  try {
    await enforceRateLimit("cart", 60, 60);
    const id = z.coerce.number().int().positive().parse(itemId);
    const q = z.coerce.number().int().min(0).max(10).parse(qty);
    const { lines, note } = await setQty(id, q);
    return { ok: true, lines, at: Date.now(), message: note ?? undefined };
  } catch (err) {
    return await fail(err);
  }
}

/** The bag as it is now (used to resync after an error). */
export async function getBag(): Promise<CartActionResult> {
  try {
    const lines = await getCurrentCartLines();
    return { ok: true, lines, at: Date.now() };
  } catch (err) {
    return await fail(err);
  }
}
