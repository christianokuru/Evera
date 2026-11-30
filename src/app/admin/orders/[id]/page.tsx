import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, MessageCircle, Phone, Printer } from "lucide-react";
import { OrderTracker } from "@/features/account/components/order-view";
import { StatusBadge } from "@/features/account/components/status-badge";
import { StatusForm } from "@/features/admin/components/orders-ui";
import { AdminHeader, Card } from "@/features/admin/components/ui";
import { adminOrder } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatDateTime } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { STATUS_LABEL, type OrderStatus } from "@/lib/order-status";

export const metadata: Metadata = { title: "Order" };
export const instant = false;

const EVENT_LABEL: Record<string, string> = {
  placed: "Order placed",
  paid: "Payment confirmed",
  payment_failed: "Payment failed",
  payment_problem: "Payment problem",
  late_payment_accepted: "Late payment accepted",
  expired: "Payment window closed",
  cancelled: "Cancelled",
  status: "Status changed",
};

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const data = await adminOrder(Number(id));
  if (!data) notFound();
  const { order: o, items, events, payments } = data;
  const status = o.status as OrderStatus;
  const wa = o.phone.replace(/\D/g, "");

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader
        title={o.number}
        sub={
          <span className="inline-flex flex-wrap items-center gap-3">
            Placed {formatDateTime(o.createdAt)} <StatusBadge status={o.status} />
          </span>
        }
        actions={
          <Link href={`/admin/orders/${o.id}/slip`} className="inline-flex h-10 items-center gap-2 rounded-full border border-espresso px-5 text-[11px] tracking-[0.2em] uppercase">
            <Printer className="size-4" strokeWidth={1.4} /> Packing slip
          </Link>
        }
      />
      <Card>
        <OrderTracker status={status} events={events} />
      </Card>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Items">
            <ul className="divide-y divide-line">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-4 py-3 text-[14px]">
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-[12px] bg-mist">{i.imageUrl ? <Image src={i.imageUrl} alt="" fill sizes="56px" className="object-cover" /> : null}</span>
                  <span className="min-w-0 flex-1">
                    {i.name}
                    <span className="block text-taupe">
                      {i.size} × {i.qty} · {formatNaira(i.unitKobo)}
                    </span>
                  </span>
                  <span>{formatNaira(i.unitKobo * i.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-[14px]">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{formatNaira(o.subtotalKobo)}</dd>
              </div>
              {o.discountKobo ? (
                <div className="flex justify-between text-sale">
                  <dt>Discount {o.couponCode ?? o.referralCode ?? ""}</dt>
                  <dd>−{formatNaira(o.discountKobo)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt>Delivery ({o.zoneName})</dt>
                <dd>{formatNaira(o.deliveryKobo)}</dd>
              </div>
              <div className="flex justify-between font-serif text-[22px]">
                <dt>Total</dt>
                <dd>{formatNaira(o.totalKobo)}</dd>
              </div>
            </dl>
          </Card>
          <Card title="History">
            <ol className="flex flex-col gap-3" data-testid="order-timeline">
              {events.map((e) => (
                <li key={e.id} className="flex gap-3 text-[14px]">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold" />
                  <span className="min-w-0 flex-1">
                    {EVENT_LABEL[e.type] ?? e.type}
                    {e.toStatus && e.type === "status" ? ` → ${STATUS_LABEL[e.toStatus as OrderStatus] ?? e.toStatus}` : ""}
                    {e.note ? <span className="block text-taupe">{e.note}</span> : null}
                    <span className="block text-[12px] text-taupe">
                      {formatDateTime(e.createdAt)} · {e.actor}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </Card>
          <Card title="Payments">
            {payments.length ? (
              <ul className="divide-y divide-line text-[14px]">
                {payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                    <span>
                      {p.reference}
                      <span className="block text-taupe">
                        {p.status}
                        {p.channel ? ` · ${p.channel}` : ""}
                        {p.verifiedAt ? ` · ${formatDateTime(p.verifiedAt)}` : ""}
                      </span>
                      {p.flagged ? <span className="mt-1 block rounded-[10px] bg-blush px-2 py-1 text-[13px]">{p.flagged}</span> : null}
                    </span>
                    <span>{formatNaira(p.paidAmountKobo ?? p.amountKobo)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-taupe">No payment attempts.</p>
            )}
          </Card>
        </div>
        <div className="flex flex-col gap-6">
          <Card title="Update status">
            <StatusForm orderId={o.id} status={status} tracking={o.tracking} />
          </Card>
          <Card title="Customer">
            <p className="text-[15px]">{o.name}</p>
            <p className="text-[14px] text-taupe">
              {o.email}
              <br />
              {o.phone}
            </p>
            <p className="mt-3 text-[14px]">
              {o.addressLine}, {o.city}, {o.state}
            </p>
            {o.notes ? <p className="mt-2 text-[13px] text-taupe">Notes: {o.notes}</p> : null}
            {o.giftNote ? <p className="mt-2 rounded-[12px] bg-blush p-3 text-[13px]">Gift note: {o.giftNote}</p> : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`tel:${o.phone}`} className="chip h-10">
                <Phone className="size-4" strokeWidth={1.4} /> Call
              </a>
              <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hello ${o.name.split(" ")[0]}, this is Evéra about your order ${o.number}.`)}`} target="_blank" rel="noopener noreferrer" className="chip h-10">
                <MessageCircle className="size-4" strokeWidth={1.4} /> WhatsApp
              </a>
              <a href={`mailto:${o.email}?subject=${encodeURIComponent(`Your Evéra order ${o.number}`)}`} className="chip h-10">
                <Mail className="size-4" strokeWidth={1.4} /> Email
              </a>
            </div>
            {o.userId ? (
              <Link href={`/admin/customers/${o.userId}`} className="mt-4 inline-block text-[13px] underline decoration-gold underline-offset-4">
                Customer profile
              </Link>
            ) : (
              <p className="mt-4 text-[12px] text-taupe">Guest checkout</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
