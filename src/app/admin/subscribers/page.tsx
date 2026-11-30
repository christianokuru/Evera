import type { Metadata } from "next";
import { Download } from "lucide-react";
import { AdminHeader, Empty } from "@/features/admin/components/ui";
import { listSubscribers } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Subscribers" };
export const instant = false;

export default async function SubscribersPage() {
  await requireAdmin();
  const rows = await listSubscribers();
  return (
    <div className="flex flex-col gap-5">
      <AdminHeader
        title="Subscribers"
        sub={`${rows.length} people on the list`}
        actions={
          <a href="/api/admin/subscribers.csv" className="inline-flex h-11 items-center gap-2 rounded-full border border-espresso px-5 text-[11px] tracking-[0.2em] uppercase">
            <Download className="size-4" /> CSV
          </a>
        }
      />
      {rows.length ? (
        <ul className="divide-y divide-line rounded-[24px] bg-cream px-5 text-[14px]">
          {rows.slice(0, 500).map((r) => (
            <li key={r.id} className="flex justify-between gap-4 py-3">
              <span>{r.email}</span>
              <span className="text-taupe">
                {r.source} · {formatDate(r.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No subscribers yet.</Empty>
      )}
    </div>
  );
}
