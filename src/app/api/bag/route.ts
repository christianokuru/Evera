import { z } from "zod";
import { getSession } from "@/features/auth/session";
import { addItems, CartError, getCurrentCartLines, setQty } from "@/features/cart/service";
import type { CartActionResult } from "@/features/cart/types";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { qtySchema } from "@/lib/validation";

/**
 * The bag, for the browser copy (features/cart/components/bag-store.ts).
 * A plain endpoint rather than Server Actions, so a bag save never holds up page navigation
 * and setting the cart cookie never triggers a full page re-render.
 */

const json = (body: CartActionResult, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const bodySchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("add"),
    items: z
      .array(
        z.union([
          z.object({ variantId: z.coerce.number().int().positive(), qty: qtySchema }),
          z.object({ bundleId: z.coerce.number().int().positive(), qty: qtySchema }),
        ]),
      )
      .min(1)
      .max(10),
  }),
  z.object({ op: z.literal("set"), itemId: z.coerce.number().int().positive(), qty: z.coerce.number().int().min(0).max(10) }),
]);

/** On failure, also send the bag as it really is so the screen can correct itself. */
async function fail(err: unknown) {
  const lines = await getCurrentCartLines().catch(() => undefined);
  if (err instanceof RateLimitError) return json({ ok: false, error: err.message, lines }, 429);
  if (err instanceof CartError) return json({ ok: false, error: err.message, lines }, 409);
  console.warn("[bag]", err);
  return json({ ok: false, error: "Something went wrong. Please try again.", lines }, 500);
}

export async function GET() {
  try {
    return json({ ok: true, lines: await getCurrentCartLines() });
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: Request) {
  // Same-origin JSON only (blocks cross-site form posts).
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin || !req.headers.get("content-type")?.includes("application/json")) {
    return json({ ok: false, error: "Not allowed." }, 403);
  }
  try {
    await enforceRateLimit("cart", 60, 60);
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ ok: false, error: "Choose a size first." }, 400);
    const body = parsed.data;
    if (body.op === "add") {
      const session = await getSession();
      const { lines, capped } = await addItems(body.items, { userId: session?.user.id, email: session?.user.email });
      return json({ ok: true, lines, message: capped ? "Added. We've capped it at what's available." : undefined });
    }
    const { lines, note } = await setQty(body.itemId, body.qty);
    return json({ ok: true, lines, message: note ?? undefined });
  } catch (err) {
    return fail(err);
  }
}
