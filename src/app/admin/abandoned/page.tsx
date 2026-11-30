import type { Metadata } from "next";
import { AdminHeader, Empty } from "@/features/admin/components/ui";
import { abandonedBags } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatDateTime } from "@/lib/format";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = { title: "Abandoned bags" };
export const instant = false;

export default async function AbandonedPage() {
  await requireAdmin();
  const rows = await abandonedBags();
  const total = rows.reduce((n, r) => n + (r.value_kobo ?? 0), 0);
  return (
    <div className="flex flex-col gap-5">
      <AdminHeader title="Abandoned bags" sub={`${rows.length} bags worth ${formatNaira(total)} · up to 2 reminder emails go out automatically`} />
      {rows.length ? (
        <div className="overflow-x-auto rounded-[24px] bg-cream">
          <table className="w-full min-w-[820px] text-[14px]">
            <thead className="border-b border-line text-left text-[11px] tracking-[0.16em] text-taupe uppercase">
              <tr>
                <th className="p-3">Customer</th>
                <th className="p-3">Items</th>
                <th className="p-3 text-right">Value</th>
                <th className="p-3">Last active</th>
                <th className="p-3">Reminders</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const phone = r.phone?.replace(/\D/g, "");
                return (
                  <tr key={r.id} className="border-b border-line align-top last:border-0">
                    <td className="p-3">
                      {r.name ?? "Guest"}
                      <span className="block text-taupe">{r.email ?? "No email yet"}</span>
                    </td>
                    <td className="p-3 text-taupe">{r.summary}</td>
                    <td className="p-3 text-right">{formatNaira(r.value_kobo ?? 0)}</td>
                    <td className="p-3 whitespace-nowrap">{formatDateTime(r.last_active_at)}</td>
                    <td className="p-3">{r.reminders_sent}/2</td>
                    <td className="p-3">
                      {phone ? (
                        <a className="chip h-9" href={`https://wa.me/${phone}?text=${encodeURIComponent("Hello from Evéra. Your bag is still saved for you, can we help with anything?")}`} target="_blank" rel="noopener noreferrer">
                          WhatsApp
                        </a>
                      ) : r.email ? (
                        <a className="chip h-9" href={`mailto:${r.email}?subject=${encodeURIComponent("Your Evéra bag")}`}>
                          Email
                        </a>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No abandoned bags. Lovely.</Empty>
      )}
    </div>
  );
}
