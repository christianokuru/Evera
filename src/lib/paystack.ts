import "server-only";
import { hmacHex, safeEqual } from "./crypto";

/** Paystack REST via fetch (no SDK). Amounts are in kobo, currency NGN only. */
// PAYSTACK_API_BASE lets local end-to-end tests use a fake Paystack; ignored in production builds.
const BASE = (process.env.NODE_ENV !== "production" && process.env.PAYSTACK_API_BASE) || "https://api.paystack.co";

export class PaystackConfigError extends Error {
  constructor() {
    super("Online payment isn't switched on yet. Please try again soon.");
  }
}

function secret() {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new PaystackConfigError();
  return key;
}

export const paystackConfigured = () => !!process.env.PAYSTACK_SECRET_KEY;

type InitResult = { authorization_url: string; access_code: string; reference: string };

export async function initializeTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<InitResult> {
  const res = await fetch(`${BASE}/transaction/initialize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      channels: ["card", "bank", "ussd", "bank_transfer"],
      metadata: input.metadata,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: InitResult } | null;
  if (!res.ok || !json?.status || !json.data) throw new Error(json?.message ?? `Paystack initialize failed (${res.status})`);
  return json.data;
}

export type VerifiedTransaction = {
  status: string; // success | failed | abandoned | reversed | ongoing ...
  reference: string;
  amount: number; // kobo
  currency: string;
  channel?: string;
  paid_at?: string | null;
};

/** Server-to-server verification by OUR reference. Never trust redirect params. */
export async function verifyTransaction(reference: string): Promise<VerifiedTransaction | null> {
  const res = await fetch(`${BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret()}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 404 || res.status === 400) return null;
  const json = (await res.json().catch(() => null)) as { status?: boolean; data?: VerifiedTransaction } | null;
  if (!res.ok || !json?.status || !json.data) throw new Error(`Paystack verify failed (${res.status})`);
  const d = json.data;
  return { status: d.status, reference: d.reference, amount: Number(d.amount), currency: d.currency, channel: d.channel, paid_at: d.paid_at };
}

/** Webhook signature: HMAC-SHA512 of the raw body with the secret key, compared in constant time. */
export async function isValidWebhookSignature(rawBody: string, signature: string | null) {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!signature || !key) return false;
  const expected = await hmacHex("SHA-512", key, rawBody);
  return safeEqual(expected, signature.trim().toLowerCase());
}
