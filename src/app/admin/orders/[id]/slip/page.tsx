import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Wordmark } from "@/components/brand/logo";
import { PrintButton } from "@/features/admin/components/print-button";
import { adminOrder } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Packing slip" };
export const instant = false;

/** Packing slip: no prices. Print CSS hides the admin sidebar. */
export default async function SlipPage({ params }: PageProps<"/admin/orders/[id]/slip">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const data = await adminOrder(Number(id));
  if (!data) notFound();
  const { order: o, items } = data;
  return (
    <div className="mx-auto max-w-2xl rounded-[24px] bg-white p-8 print:rounded-none print:p-0" data-testid="packing-slip">
      <div className="no-print mb-6 flex justify-end">
        <PrintButton />
      </div>
      <div className="flex items-start justify-between">
        <Wordmark className="text-[24px]" />
        <div className="text-right text-[13px]">
          <p className="font-serif text-[22px]">{o.number}</p>
          <p className="text-taupe">{formatDate(o.createdAt)}</p>
        </div>
      </div>
      <div className="mt-10 grid grid-cols-2 gap-6 text-[14px]">
        <div>
          <p className="eyebrow mb-2">Deliver to</p>
          <p>
            {o.name}
            <br />
            {o.phone}
            <br />
            {o.addressLine}
            <br />
            {o.city}, {o.state}
          </p>
        </div>
        <div>
          <p className="eyebrow mb-2">Delivery</p>
          <p>
            {o.zoneName}
            {o.tracking ? (
              <>
                <br />
                {o.tracking}
              </>
            ) : null}
          </p>
          {o.notes ? <p className="mt-2 text-taupe">{o.notes}</p> : null}
        </div>
      </div>
      <table className="mt-10 w-full text-[14px]">
        <thead>
          <tr className="border-b border-espresso text-left text-[11px] tracking-[0.2em] uppercase">
            <th className="py-2 font-normal">Item</th>
            <th className="py-2 font-normal">Size</th>
            <th className="py-2 text-right font-normal">Qty</th>
            <th className="py-2 text-right font-normal">Packed</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id} className="border-b border-line">
              <td className="py-3">{i.name}</td>
              <td className="py-3">{i.size}</td>
              <td className="py-3 text-right">{i.qty}</td>
              <td className="py-3 text-right">☐</td>
            </tr>
          ))}
        </tbody>
      </table>
      {o.giftNote ? (
        <div className="mt-10 rounded-[16px] border border-line p-5">
          <p className="eyebrow mb-2">Gift note (handwrite)</p>
          <p className="font-serif text-[20px] italic">&ldquo;{o.giftNote}&rdquo;</p>
        </div>
      ) : null}
      <p className="mt-12 text-center font-serif text-[18px] italic text-taupe">Thank you for choosing Evéra. Your skin&rsquo;s quiet luxury.</p>
    </div>
  );
}
