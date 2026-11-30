import { exportOrders } from "@/features/admin/repository";
import { adminOrNull } from "@/features/auth/session";
import { csvResponse } from "@/lib/csv";
import { formatDateTime } from "@/lib/format";
import { STATUS_LABEL, type OrderStatus } from "@/lib/order-status";

/** CSV of the currently filtered orders list (same filters as the page). */
export async function GET(req: Request) {
  if (!(await adminOrNull())) return new Response("Not found", { status: 404 });
  const p = new URL(req.url).searchParams;
  const rows = await exportOrders({ q: p.get("q") ?? undefined, status: p.get("status") ?? undefined, from: p.get("from") ?? undefined, to: p.get("to") ?? undefined });
  const naira = (k: number) => (k / 100).toFixed(2);
  return csvResponse(`evera-orders-${new Date().toISOString().slice(0, 10)}.csv`, [
    ["Order", "Placed (Lagos)", "Status", "Customer", "Email", "Phone", "Address", "City", "State", "Area", "Subtotal (NGN)", "Discount (NGN)", "Delivery (NGN)", "Total (NGN)", "Code", "Tracking"],
    ...rows.map((o) => [
      o.number,
      formatDateTime(o.createdAt),
      STATUS_LABEL[o.status as OrderStatus] ?? o.status,
      o.name,
      o.email,
      o.phone,
      o.addressLine,
      o.city,
      o.state,
      o.zoneName,
      naira(o.subtotalKobo),
      naira(o.discountKobo),
      naira(o.deliveryKobo),
      naira(o.totalKobo),
      o.couponCode ?? o.referralCode ?? "",
      o.tracking ?? "",
    ]),
  ]);
}
