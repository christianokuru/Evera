import { getCustomer } from "@/features/account/session";
import { exportData } from "@/features/account/repository";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";

/** "Download my data" (NDPA/GDPR): everything we hold about the signed-in customer, as JSON. */
export async function GET() {
  const me = await getCustomer();
  if (!me) return new Response("Please sign in.", { status: 401 });
  try {
    await enforceRateLimit("export", 5, 3600);
  } catch (e) {
    if (e instanceof RateLimitError) return new Response(e.message, { status: 429 });
    throw e;
  }
  const data = await exportData(me.id, me.email);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="evera-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
