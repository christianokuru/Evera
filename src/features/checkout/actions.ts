"use server";

import { cookies } from "next/headers";
import { getSession } from "@/features/auth/session";
import { getCartLines, readCartId, saveCartEmail } from "@/features/cart/service";
import { saveAddressIfNew } from "@/features/account/repository";
import { PaystackConfigError } from "@/lib/paystack";
import { formatNaira } from "@/lib/money";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { emailSchema } from "@/lib/validation";
import { quote } from "./pricing";
import { findOrderByNumber } from "./repository";
import { placeOrderSchema, quoteInputSchema, type PlaceOrderInput } from "./schema";
import { CheckoutError, closeUnpaidOrder, createOrder, expireStaleOrders, startPayment } from "./service";

export type QuoteView = {
  subtotal: string;
  discount: string | null;
  discountLabel: string | null;
  discountError: string | null;
  delivery: string;
  total: string;
  totalKobo: number;
  freeDeliveryNote: string | null;
};

/** Live totals for the checkout summary (always server-computed). */
export async function quoteCheckout(input: unknown): Promise<QuoteView | { error: string }> {
  try {
    await enforceRateLimit("quote", 60, 60);
    const data = quoteInputSchema.parse(input);
    const session = await getSession();
    const lines = await getCartLines(await readCartId());
    const email = data.email ? emailSchema.safeParse(data.email) : null;
    const q = await quote({
      lines,
      zoneId: data.zoneId ?? null,
      code: data.code || null,
      email: email?.success ? email.data : (session?.user.email ?? null),
      userId: session?.user.id ?? null,
    });
    const left = q.freeDeliveryFromKobo ? q.freeDeliveryFromKobo - (q.subtotalKobo - q.discountKobo) : null;
    return {
      subtotal: formatNaira(q.subtotalKobo),
      discount: q.discountKobo ? `−${formatNaira(q.discountKobo)}` : null,
      discountLabel: q.discountLabel,
      discountError: q.discountError,
      delivery: q.zone ? (q.deliveryKobo ? formatNaira(q.deliveryKobo) : "Complimentary") : "Choose area",
      total: formatNaira(q.totalKobo),
      totalKobo: q.totalKobo,
      freeDeliveryNote: left && left > 0 ? `Add ${formatNaira(left)} more for complimentary delivery` : null,
    };
  } catch (err) {
    if (err instanceof RateLimitError) return { error: err.message };
    return { error: "Couldn't update totals." };
  }
}

/** Saves the email as soon as it's typed (enables the abandoned-bag reminder). */
export async function saveCheckoutContact(emailRaw: string) {
  const email = emailSchema.safeParse(emailRaw);
  if (!email.success) return;
  try {
    await enforceRateLimit("contact", 30, 60);
    await saveCartEmail(email.data);
  } catch {
    /* best effort */
  }
}

export type PlaceOrderResult = { ok: true; redirectUrl: string; orderNumber: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

const lastOrderCookie = async (number: string) =>
  (await cookies()).set("ev_last_order", number, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
    secure: (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://"),
  });

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  try {
    await enforceRateLimit("checkout", 8, 300);
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { ok: false, error: "Please check the highlighted fields.", fieldErrors };
  }
  const d = parsed.data;
  const session = await getSession();
  const userId = session?.user.emailVerified ? session.user.id : null;

  // Free stock held by abandoned checkouts before reserving.
  await expireStaleOrders().catch(() => undefined);

  const lines = await getCartLines(await readCartId());
  let created: Awaited<ReturnType<typeof createOrder>>;
  try {
    created = await createOrder({
      lines,
      email: d.email,
      phone: d.phone,
      name: d.name,
      zoneId: d.zoneId,
      addressLine: d.addressLine,
      city: d.city,
      state: d.state,
      notes: d.notes || null,
      giftNote: d.giftNote || null,
      code: d.code || null,
      userId,
    });
  } catch (err) {
    if (err instanceof CheckoutError) return { ok: false, error: err.message };
    console.error("[checkout] create failed", err);
    return { ok: false, error: "We couldn't place your order. Please try again." };
  }

  if (userId && d.saveAddress) {
    await saveAddressIfNew(userId, { recipient: d.name, phone: d.phone, line1: d.addressLine, city: d.city, state: d.state, zoneId: d.zoneId }).catch(
      () => undefined,
    );
  }

  try {
    const redirectUrl = await startPayment(created.order.id);
    // The bag is kept until payment succeeds (cleared on /checkout/complete).
    await lastOrderCookie(created.order.number);
    return { ok: true, redirectUrl, orderNumber: created.order.number };
  } catch (err) {
    // Payment couldn't start: cancel the order and return the stock. The bag stays intact.
    await closeUnpaidOrder(created.order.id, "cancelled", "Payment could not be started").catch(() => undefined);
    console.warn("[checkout] payment start failed", err);
    return {
      ok: false,
      error:
        err instanceof PaystackConfigError
          ? "Online payment isn't switched on yet. Your bag is saved; please try again soon or message us on WhatsApp."
          : "We couldn't reach the payment provider. Your bag is saved, please try again.",
    };
  }
}

/** Retry payment for an unpaid order (account, track page, complete page). */
export async function retryPayment(orderNumber: string, emailRaw: string): Promise<PlaceOrderResult> {
  try {
    await enforceRateLimit("retry-pay", 10, 300);
    const email = emailSchema.parse(emailRaw);
    const o = await findOrderByNumber(String(orderNumber).trim().toUpperCase());
    if (!o || o.email !== email) return { ok: false, error: "Order not found." };
    const redirectUrl = await startPayment(o.id, { fresh: true });
    await lastOrderCookie(o.number);
    return { ok: true, redirectUrl, orderNumber: o.number };
  } catch (err) {
    if (err instanceof CheckoutError || err instanceof RateLimitError || err instanceof PaystackConfigError) return { ok: false, error: err.message };
    return { ok: false, error: "We couldn't start the payment. Please try again." };
  }
}
