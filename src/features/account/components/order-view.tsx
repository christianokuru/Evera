import Image from "next/image";
import { Check } from "lucide-react";
import { cn } from "cn";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { STATUS_LABEL, TRACKER_STEPS, trackerIndex, type OrderStatus } from "@/lib/order-status";

type Order = {
  number: string;
  status: string;
  createdAt: Date;
  paidAt: Date | null;
  name: string;
  phone: string;
  addressLine: string;
  city: string;
  state: string;
  etaText: string | null;
  tracking: string | null;
  subtotalKobo: number;
  discountKobo: number;
  deliveryKobo: number;
  totalKobo: number;
  couponCode: string | null;
  giftNote: string | null;
};
type Item = { id: number; name: string; size: string; qty: number; unitKobo: number; imageUrl: string | null };
type Event = { id: number; type: string; toStatus: string | null; createdAt: Date };

/** Confirmed → Preparing → Shipped → Delivered, with the date each step happened. */
export function OrderTracker({ status, events }: { status: OrderStatus; events: Event[] }) {
  const idx = trackerIndex(status);
  if (idx < 0) {
    return (
      <p className="rounded-[20px] bg-cream p-5 text-[15px]">
        Status: <strong>{STATUS_LABEL[status]}</strong>
      </p>
    );
  }
  const when = (s: string) => events.filter((e) => e.toStatus === s).at(-1)?.createdAt;
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Order progress">
      {TRACKER_STEPS.map((s, i) => {
        const done = i <= idx;
        const at = when(s);
        return (
          <li key={s} className="flex flex-col gap-3" aria-current={i === idx ? "step" : undefined}>
            <div className="flex items-center gap-2">
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-[11px]", done ? "border-espresso bg-espresso text-ivory" : "border-line bg-cream text-taupe")}>
                {done ? <Check className="size-3.5" strokeWidth={1.8} /> : i + 1}
              </span>
              {i < TRACKER_STEPS.length - 1 ? <span className={cn("h-px flex-1", i < idx ? "bg-espresso" : "bg-line")} /> : null}
            </div>
            <div>
              <p className={cn("text-[12px] tracking-[0.12em] uppercase", done ? "text-espresso" : "text-taupe")}>{STATUS_LABEL[s]}</p>
              {done && at ? <p className="text-[11px] text-taupe">{formatDate(at)}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const EVENT_LABEL: Record<string, string> = {
  placed: "Order placed",
  paid: "Payment confirmed",
  expired: "Payment window closed",
  cancelled: "Order cancelled",
  late_payment_accepted: "Payment received",
};

export function OrderView({ order, items, events }: { order: Order; items: Item[]; events: Event[] }) {
  const status = order.status as OrderStatus;
  const timeline = events.filter((e) => EVENT_LABEL[e.type] || (e.type === "status" && e.toStatus));
  return (
    <div className="flex flex-col gap-8">
      <OrderTracker status={status} events={events} />
      {status === "shipped" && order.tracking ? (
        <p className="rounded-[20px] bg-blush p-5 text-[15px]">
          On its way with <strong>{order.tracking}</strong>.
        </p>
      ) : null}
      <div className="grid gap-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <ul className="divide-y divide-line border-y border-line">
            {items.map((i) => (
              <li key={i.id} className="flex items-center gap-4 py-4">
                <span className="relative size-16 shrink-0 overflow-hidden rounded-[14px] bg-mist">
                  {i.imageUrl ? <Image src={i.imageUrl} alt="" fill sizes="64px" className="object-cover" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-[19px] leading-tight">{i.name}</span>
                  <span className="text-[13px] text-taupe">
                    {i.size} × {i.qty}
                  </span>
                </span>
                <span className="text-[14px]">{formatNaira(i.unitKobo * i.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-2 text-[14px]">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatNaira(order.subtotalKobo)}</dd>
            </div>
            {order.discountKobo ? (
              <div className="flex justify-between text-sale">
                <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                <dd>−{formatNaira(order.discountKobo)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt>Delivery</dt>
              <dd>{order.deliveryKobo ? formatNaira(order.deliveryKobo) : "Complimentary"}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 font-serif text-[22px]">
              <dt>Total</dt>
              <dd>{formatNaira(order.totalKobo)}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-col gap-6 text-[14px]">
          <div>
            <p className="eyebrow mb-2">Delivering to</p>
            <p>
              {order.name} · {order.phone}
              <br />
              {order.addressLine}, {order.city}, {order.state}
            </p>
            {order.etaText && trackerIndex(status) >= 0 && status !== "delivered" ? <p className="mt-2 text-taupe">Expected {order.etaText}</p> : null}
          </div>
          {order.giftNote ? (
            <div>
              <p className="eyebrow mb-2">Gift note</p>
              <p className="font-serif text-[18px] italic">&ldquo;{order.giftNote}&rdquo;</p>
            </div>
          ) : null}
          {timeline.length ? (
            <div>
              <p className="eyebrow mb-2">History</p>
              <ul className="space-y-1.5">
                {timeline.map((e) => (
                  <li key={e.id} className="flex justify-between gap-4">
                    <span>{EVENT_LABEL[e.type] ?? STATUS_LABEL[e.toStatus as OrderStatus] ?? e.type}</span>
                    <span className="text-taupe">{formatDateTime(e.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
