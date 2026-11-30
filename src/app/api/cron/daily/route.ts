import { runDailyJobs } from "@/features/growth/cron";
import { safeEqual } from "@/lib/crypto";

/** Daily jobs. Called by the Cloudflare Cron Trigger (worker.ts) with the CRON_SECRET bearer token. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response("Unauthorized", { status: 401 });
  const result = await runDailyJobs();
  console.info("[cron] daily", result);
  return Response.json({ ok: true, ...result });
}

export const GET = () => new Response("Method not allowed", { status: 405 });
