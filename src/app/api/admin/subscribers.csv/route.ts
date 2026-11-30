import { listSubscribers } from "@/features/admin/repository";
import { adminOrNull } from "@/features/auth/session";
import { csvResponse } from "@/lib/csv";
import { formatDateTime } from "@/lib/format";

export async function GET() {
  if (!(await adminOrNull())) return new Response("Not found", { status: 404 });
  const rows = await listSubscribers();
  return csvResponse(`evera-subscribers-${new Date().toISOString().slice(0, 10)}.csv`, [["Email", "Source", "Joined (Lagos)"], ...rows.map((r) => [r.email, r.source, formatDateTime(r.createdAt)])]);
}
