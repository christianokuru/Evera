import { settlePayment } from "@/features/checkout/service";
import { isValidWebhookSignature } from "@/lib/paystack";

/**
 * Paystack webhook: constant-time HMAC-SHA512 check on the raw body, then we
 * re-verify the transaction server-to-server by our own reference (the event
 * body itself is never trusted for amounts or status).
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 100_000 || !(await isValidWebhookSignature(raw, req.headers.get("x-paystack-signature")))) {
    return new Response("Unauthorized", { status: 401 });
  }
  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const reference = event.data?.reference;
  if (event.event === "charge.success" && typeof reference === "string" && reference.length <= 80) {
    try {
      await settlePayment(reference);
    } catch (err) {
      console.error("[paystack] settle failed", err);
      return new Response("Retry later", { status: 500 }); // Paystack retries
    }
  }
  return new Response("ok");
}
