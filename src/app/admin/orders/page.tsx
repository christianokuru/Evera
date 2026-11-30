import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cn } from "cn";
import { OrdersTable, OrdersToolbar } from "@/features/admin/components/orders-ui";
import { AdminHeader, Empty, Pager } from "@/features/admin/components/ui";
import { listOrders } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatDateTime } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { ORDER_STATUSES, STATUS_LABEL, type OrderStatus } from "@/lib/order-status";

export const metadata: Metadata = { title: "Orders" };
export const instant = false;

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const sp = await searchParams;
  const filter = { q: str(sp.q), status: str(sp.status), from: str(sp.from), to: str(sp.to), page: Number(str(sp.page) ?? 1) || 1 };
  const { rows, total, page, pages, byStatus } = await listOrders(filter);
  const all = Object.values(byStatus).reduce((a, b) => a + (b ?? 0), 0);
  const toShip = (byStatus.confirmed ?? 0) + (byStatus.preparing ?? 0);

  const tab = (status: string | undefined, label: string, n: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: filter.q, from: filter.from, to: filter.to })) if (v) p.set(k, v);
    if (status) p.set("status", status);
    const active = (filter.status ?? "") === (status ?? "");
    return (
      <Link
        key={label}
        href={`/admin/orders${p.size ? `?${p}` : ""}`}
        aria-current={active ? "page" : undefined}
        className={cn("inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[13px]", active ? "bg-espresso text-ivory" : "bg-cream hover:bg-mist")}
        data-testid={`tab-${status ?? "all"}`}
      >
        {label} <span className={cn("rounded-full px-1.5 text-[11px]", active ? "bg-ivory/20" : "bg-mist")}>{n}</span>
      </Link>
    );
  };
  const pageHref = (n: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(filter)) if (v && k !== "page") p.set(k, String(v));
    p.set("page", String(n));
    return `/admin/orders?${p}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <AdminHeader title="Orders" sub={`${total} order${total === 1 ? "" : "s"}`} />
      <Suspense>
        <OrdersToolbar />
      </Suspense>
      <nav aria-label="Status" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {tab(undefined, "All", all)}
        {tab("to_ship", "To ship", toShip)}
        {(ORDER_STATUSES as readonly OrderStatus[]).map((s) => tab(s, STATUS_LABEL[s], byStatus[s] ?? 0))}
      </nav>
      {rows.length ? (
        <OrdersTable
          rows={rows.map((o) => ({
            id: o.id,
            number: o.number,
            name: o.name,
            phone: o.phone,
            createdAt: formatDateTime(o.createdAt),
            total: formatNaira(o.totalKobo),
            status: o.status as OrderStatus,
            city: `${o.city}, ${o.state}`,
            zone: o.zoneName,
          }))}
        />
      ) : (
        <Empty>No orders match. Try a different search, status or date range.</Empty>
      )}
      <Pager page={page} pages={pages} href={pageHref} />
    </div>
  );
}
