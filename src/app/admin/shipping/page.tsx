import type { Metadata } from "next";
import { ZoneRow } from "@/features/admin/components/admin-forms";
import { AdminHeader, FieldGuide } from "@/features/admin/components/ui";
import { allZones } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";

export const metadata: Metadata = { title: "Delivery areas" };
export const instant = false;

export default async function ShippingPage() {
  await requireAdmin();
  const zones = await allZones();
  return (
    <div className="flex flex-col gap-3">
      <AdminHeader title="Delivery areas" sub="Fee, free-delivery threshold and delivery time for each area. Customers choose one at checkout." />
      <FieldGuide
        items={[
          ["Area name", "What customers pick at checkout, e.g. Lagos Island."],
          ["Areas covered", "Places included, so customers know which to pick, e.g. Ikoyi, VI, Lekki."],
          ["Fee ₦", "Delivery charge for this area."],
          ["Free over ₦", "Bag total that makes delivery free. Empty = never free."],
          ["Delivery time", "Shown to the customer, e.g. “in 1–2 working days”."],
          ["On", "Untick to stop offering this area."],
        ]}
      />
      {zones.map((z) => (
        <ZoneRow key={z.id} zone={{ id: z.id, name: z.name, areas: z.areas, feeNaira: z.feeKobo / 100, freeOverNaira: z.freeOverKobo ? z.freeOverKobo / 100 : null, etaText: z.etaText, active: z.active }} />
      ))}
      <ZoneRow zone={{ name: "", areas: "", feeNaira: 0, freeOverNaira: null, etaText: "", active: true }} />
    </div>
  );
}
