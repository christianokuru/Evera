"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Download, Loader2, Search } from "lucide-react";
import { toast } from "@/components/shared/toast";
import { bulkUpdateStatus, updateOrderStatus } from "../actions";
import { useConfirm } from "@/components/shared/confirm";
import { StatusBadge } from "@/features/account/components/status-badge";
import { ALLOWED_TRANSITIONS, STATUS_LABEL, type OrderStatus } from "@/lib/order-status";
import { cn } from "cn";

export function OrdersToolbar() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [from, setFrom] = useState(params.get("from") ?? "");
  const [to, setTo] = useState(params.get("to") ?? "");

  function apply(e?: React.FormEvent) {
    e?.preventDefault();
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ q, from, to })) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    router.push(`${path}?${next}`);
  }
  const csv = new URLSearchParams(params);
  csv.delete("page");

  return (
    <form onSubmit={apply} className="flex flex-wrap items-end gap-3" data-testid="orders-toolbar">
      <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-cream px-4 sm:min-w-72">
        <Search className="size-4 text-taupe" strokeWidth={1.4} />
        <span className="sr-only">Search orders</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order no., name, email or phone" className="min-w-0 flex-1 bg-transparent outline-none" data-testid="orders-search" />
      </label>
      <label className="flex flex-col gap-1 text-[12px]">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-11 rounded-full border border-line bg-cream px-3" /></label>
      <label className="flex flex-col gap-1 text-[12px]">To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-11 rounded-full border border-line bg-cream px-3" /></label>
      <button type="submit" className="h-11 rounded-full bg-espresso px-6 text-[11px] tracking-[0.2em] text-ivory uppercase">Apply</button>
      <a href={`/api/admin/orders.csv?${csv}`} className="inline-flex h-11 items-center gap-2 rounded-full border border-espresso px-5 text-[11px] tracking-[0.2em] uppercase" data-testid="orders-csv">
        <Download className="size-4" /> CSV
      </a>
    </form>
  );
}

type Row = { id: number; number: string; name: string; phone: string; createdAt: string; total: string; status: OrderStatus; city: string; zone: string | null };

export function OrdersTable({ rows }: { rows: Row[] }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [pending, start] = useTransition();
  const confirm = useConfirm();
  const all = rows.length > 0 && selected.length === rows.length;

  async function bulk(to: "preparing" | "delivered") {
    if (!(await confirm({ title: `Mark ${selected.length} order${selected.length === 1 ? "" : "s"} as ${STATUS_LABEL[to].toLowerCase()}?`, body: "Orders that can't move to this status are skipped." }))) return;
    start(async () => {
      const res = await bulkUpdateStatus(selected, to);
      if (res.ok) {
        toast(res.message ?? "Updated");
        setSelected([]);
      } else toast(res.error, "error");
    });
  }

  return (
    <div className="min-w-0">
      {selected.length ? (
        <div className="sticky top-14 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-[20px] bg-espresso p-3 text-ivory lg:top-2" data-testid="bulk-bar">
          <span className="px-2">{selected.length} selected</span>
          <button type="button" disabled={pending} onClick={() => bulk("preparing")} className="h-10 rounded-full bg-blush px-4 text-[13px] text-espresso">Mark preparing</button>
          <button type="button" disabled={pending} onClick={() => bulk("delivered")} className="h-10 rounded-full bg-ivory px-4 text-[13px] text-espresso">Mark delivered</button>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          <button type="button" onClick={() => setSelected([])} className="ml-auto text-sm underline">Clear</button>
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-[24px] bg-cream">
        <table className="w-full min-w-[760px] text-[14px]">
          <thead className="border-b border-line text-left text-[11px] tracking-[0.16em] text-taupe uppercase">
            <tr>
              <th className="w-10 p-3">
                <input type="checkbox" aria-label="Select all" checked={all} onChange={() => setSelected(all ? [] : rows.map((r) => r.id))} className="size-4 accent-[var(--ev-espresso)]" />
              </th>
              <th className="p-3">Order</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Placed</th>
              <th className="p-3">Delivery</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0 hover:bg-mist" data-testid="order-row">
                <td className="p-3">
                  <input
                    type="checkbox"
                    aria-label={`Select ${r.number}`}
                    checked={selected.includes(r.id)}
                    onChange={() => setSelected((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))}
                    className="size-4 accent-[var(--ev-espresso)]"
                  />
                </td>
                <td className="p-3"><Link href={`/admin/orders/${r.id}`} className="underline-offset-4 hover:underline">{r.number}</Link></td>
                <td className="p-3"><span className="block">{r.name}</span><span className="text-taupe">{r.phone}</span></td>
                <td className="p-3 whitespace-nowrap">{r.createdAt}</td>
                <td className="p-3">{r.city}{r.zone ? <span className="block text-taupe">{r.zone}</span> : null}</td>
                <td className="p-3"><StatusBadge status={r.status} /></td>
                <td className="p-3 text-right whitespace-nowrap">{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function StatusForm({ orderId, status, tracking }: { orderId: number; status: OrderStatus; tracking: string | null }) {
  const options = ALLOWED_TRANSITIONS[status];
  const [to, setTo] = useState<OrderStatus | "">(options[0] ?? "");
  const [rider, setRider] = useState(tracking ?? "");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confirm = useConfirm();

  if (!options.length) return <p className="text-[14px] text-taupe">This order is {STATUS_LABEL[status].toLowerCase()}. No further changes.</p>;
  const needsTracking = to === "shipped";

  return (
    <form
      className="flex flex-col gap-3"
      data-testid="status-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!to) return;
        setError(null);
        if (to === "cancelled" || to === "refunded") {
          const ok = await confirm({
            title: to === "cancelled" ? "Cancel this order?" : "Mark as refunded?",
            body: to === "cancelled" ? "Stock goes back on sale and the customer is emailed. Refund any payment in Paystack." : "Make sure you've refunded the payment in Paystack first. The customer is emailed.",
            confirmLabel: to === "cancelled" ? "Cancel order" : "Mark refunded",
            destructive: true,
          });
          if (!ok) return;
        }
        start(async () => {
          const res = await updateOrderStatus(orderId, to, rider || null, note || null);
          if (res.ok) {
            toast(res.message ?? "Updated");
            setNote("");
          } else setError(res.error);
        });
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="label mb-0">Move to</span>
        <select value={to} onChange={(e) => setTo(e.target.value as OrderStatus)} className="field" data-testid="status-select">
          {options.map((o) => <option key={o} value={o}>{STATUS_LABEL[o]}</option>)}
        </select>
      </label>
      {needsTracking ? (
        <label className="flex flex-col gap-1.5">
          <span className="label mb-0">Courier & tracking number (required)</span>
          <input value={rider} onChange={(e) => setRider(e.target.value)} maxLength={120} placeholder="e.g. GIG Logistics · GIG123456" className="field" data-testid="tracking-input" />
        </label>
      ) : null}
      <label className="flex flex-col gap-1.5">
        <span className="label mb-0">Note (internal)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="field" />
      </label>
      {error ? <p className="text-[13px] text-destructive" role="alert">{error}</p> : null}
      <button type="submit" disabled={pending || !to} className={cn("inline-flex h-12 items-center justify-center gap-2 rounded-full text-[11px] tracking-[0.2em] uppercase", to === "cancelled" || to === "refunded" ? "bg-destructive text-white" : "bg-espresso text-ivory")} data-testid="status-submit">
        {pending ? <Loader2 className="size-4 animate-spin" /> : null} Update status
      </button>
    </form>
  );
}
