import { z } from "zod";
import { deletePushSubscription, savePushSubscription } from "@/features/admin/repository";
import { adminOrNull } from "@/features/auth/session";
import { isAllowedPushEndpoint } from "@/lib/push-crypto";
import { pushConfigured, pushToAdmin } from "@/lib/push";

const subSchema = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

/** Save this device for new-order alerts (admin only, known push services only). */
export async function POST(req: Request) {
  const session = await adminOrNull();
  if (!session) return new Response("Not found", { status: 404 });
  if (!pushConfigured()) return Response.json({ error: "Alerts aren't set up on the server yet (VAPID keys missing)." }, { status: 503 });
  const parsed = subSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid subscription." }, { status: 400 });
  if (!isAllowedPushEndpoint(parsed.data.endpoint)) return Response.json({ error: "That push service isn't supported." }, { status: 400 });
  await savePushSubscription(session.user.id, {
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
    userAgent: req.headers.get("user-agent")?.slice(0, 200) ?? null,
  });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const session = await adminOrNull();
  if (!session) return new Response("Not found", { status: 404 });
  const body = (await req.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (typeof body?.endpoint === "string") await deletePushSubscription(session.user.id, body.endpoint.slice(0, 1000));
  return Response.json({ ok: true });
}

/** Send a test notification to the admin's devices. */
export async function PUT() {
  const session = await adminOrNull();
  if (!session) return new Response("Not found", { status: 404 });
  const res = await pushToAdmin({ title: "Test alert from Evéra", body: "Order alerts are working on this device.", url: "/admin", tag: "test" });
  if (!res.sent) return Response.json({ error: res.errors[0] ?? "No devices are switched on yet.", ...res }, { status: 400 });
  return Response.json(res);
}
