import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { encryptPayload, isAllowedPushEndpoint, vapidAuthorization } from "./push-crypto";

export type PushPayload = { title: string; body: string; url: string; tag?: string };

export const pushConfigured = () =>
  !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);

export type PushSendResult = { ok: true } | { ok: false; status: number | null; gone: boolean; error: string };

/** Send one notification. `fetcher` is injectable for tests. */
export async function sendPush(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
  fetcher: typeof fetch = fetch,
): Promise<PushSendResult> {
  if (!pushConfigured()) return { ok: false, status: null, gone: false, error: "Alerts aren't set up yet (VAPID keys missing)." };
  if (!isAllowedPushEndpoint(sub.endpoint)) return { ok: false, status: null, gone: true, error: "Unknown push service." };
  try {
    const body = await encryptPayload(new TextEncoder().encode(JSON.stringify(payload)), sub);
    const authorization = await vapidAuthorization(sub.endpoint, {
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      privateKey: process.env.VAPID_PRIVATE_KEY!,
      subject: process.env.VAPID_SUBJECT!,
    });
    const res = await fetcher(sub.endpoint, {
      method: "POST",
      headers: {
        Authorization: authorization,
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: "86400",
        Urgency: "high",
      },
      body: body as BodyInit,
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    const text = await res.text().catch(() => "");
    return { ok: false, status: res.status, gone: res.status === 404 || res.status === 410, error: `Push service answered ${res.status}${text ? `: ${text.slice(0, 160)}` : ""}` };
  } catch (err) {
    return { ok: false, status: null, gone: false, error: err instanceof Error ? err.message : "Push failed" };
  }
}

/** Alert every device of the verified ADMIN_EMAIL user. Expired subscriptions are dropped. */
export async function pushToAdmin(payload: PushPayload, fetcher: typeof fetch = fetch) {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!admin || !pushConfigured()) return { sent: 0, failed: 0, errors: ["Alerts aren't set up on the server yet (VAPID keys missing)."] };
  const db = getDb();
  const subs = await db
    .select({ id: s.pushSubscription.id, endpoint: s.pushSubscription.endpoint, p256dh: s.pushSubscription.p256dh, auth: s.pushSubscription.auth })
    .from(s.pushSubscription)
    .innerJoin(s.user, eq(s.user.id, s.pushSubscription.userId))
    .where(and(eq(s.user.email, admin), eq(s.user.emailVerified, true)));
  let sent = 0;
  const gone: number[] = [];
  const errors: string[] = [];
  for (const sub of subs) {
    const r = await sendPush(sub, payload, fetcher);
    if (r.ok) sent++;
    else {
      if (r.gone) gone.push(sub.id);
      errors.push(r.error);
      console.warn("[push]", r.error);
    }
  }
  if (gone.length) await db.delete(s.pushSubscription).where(inArray(s.pushSubscription.id, gone));
  if (!subs.length) errors.push("No devices are switched on for alerts yet.");
  return { sent, failed: subs.length - sent, errors };
}
