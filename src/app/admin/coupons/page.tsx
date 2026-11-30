import type { Metadata } from "next";
import { CouponForm, CouponToggle } from "@/features/admin/components/admin-forms";
import { AdminHeader, Empty } from "@/features/admin/components/ui";
import { couponsWithRevenue } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatDate } from "@/lib/format";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = { title: "Coupons" };
export const instant = false;

export default async function CouponsPage() {
  await requireAdmin();
  const rows = await couponsWithRevenue();
  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title="Coupons" sub="Each code works once per email. Influencer codes show the revenue they bring." />
      <CouponForm />
      {rows.length ? (
        <div className="overflow-x-auto rounded-[24px] bg-cream">
          <table className="w-full min-w-[760px] text-[14px]">
            <thead className="border-b border-line text-left text-[11px] tracking-[0.16em] text-taupe uppercase">
              <tr>
                <th className="p-3">Code</th>
                <th className="p-3">Discount</th>
                <th className="p-3">Rules</th>
                <th className="p-3">Influencer</th>
                <th className="p-3 text-right">Orders</th>
                <th className="p-3 text-right">Revenue</th>
                <th className="p-3">On</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ c, orders, revenue }) => (
                <tr key={c.id} className="border-b border-line last:border-0" data-testid="coupon-row">
                  <td className="p-3 tracking-wider">{c.code}</td>
                  <td className="p-3">{c.kind === "percent" ? `${c.value}%` : formatNaira(c.value)}</td>
                  <td className="p-3 text-taupe">
                    {c.minSubtotalKobo ? `Min ${formatNaira(c.minSubtotalKobo)} · ` : ""}
                    {c.usedCount}/{c.maxUses ?? "∞"} used{c.endsAt ? ` · ends ${formatDate(c.endsAt)}` : ""}
                    {c.source === "welcome" ? " · first order only" : ""}
                  </td>
                  <td className="p-3">{c.influencer ?? "—"}</td>
                  <td className="p-3 text-right">{orders}</td>
                  <td className="p-3 text-right">{formatNaira(revenue)}</td>
                  <td className="p-3">
                    <CouponToggle id={c.id} active={c.active} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No coupons yet.</Empty>
      )}
    </div>
  );
}
