import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { InfoPage } from "@/components/store/info-page";
import { getZones } from "@/features/catalogue/repository";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = {
  title: "Delivery across Nigeria",
  description: "Evéra delivers across Nigeria. Lagos in 1–2 working days, with complimentary delivery on larger orders. See fees and timings by area.",
  alternates: { canonical: "/shipping" },
};

async function Zones() {
  await connection();
  const zones = await getZones();
  return (
    <table className="my-8 w-full text-left text-[15px]">
      <thead>
        <tr className="border-b border-line text-[11px] tracking-[0.2em] text-taupe uppercase">
          <th className="py-3 font-normal">Area</th>
          <th className="py-3 font-normal">Arrives</th>
          <th className="py-3 text-right font-normal">Fee</th>
        </tr>
      </thead>
      <tbody>
        {zones.map((z) => (
          <tr key={z.id} className="border-b border-line align-top">
            <td className="py-4 pr-4">
              {z.name}
              <span className="block text-[13px] text-taupe">{z.areas}</span>
            </td>
            <td className="py-4 pr-4">{z.etaText.replace(/^in /, "")}</td>
            <td className="py-4 text-right">
              {formatNaira(z.feeKobo)}
              {z.freeOverKobo ? <span className="block text-[12px] text-taupe">Free over {formatNaira(z.freeOverKobo)}</span> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function ShippingPage() {
  return (
    <InfoPage slug="shipping" name="Delivery" eyebrow="Order care" title={<>Delivered with <em>care.</em></>} lede="Wrapped by hand in Lagos and sent across Nigeria.">
      <p>Orders placed before 12pm on a working day are packed the same day. You&rsquo;ll get an email with the courier and tracking number as soon as your parcel leaves us.</p>
      <Suspense fallback={<div className="my-8 h-64 animate-pulse rounded-[20px] bg-mist" />}>
        <Zones />
      </Suspense>
      <h2>Good to know</h2>
      <ul>
        <li>Working days are Monday to Friday, excluding public holidays.</li>
        <li>The courier will call the phone number you give at checkout, so please double-check it.</li>
        <li>If a delivery attempt fails, the courier will try again the next working day.</li>
      </ul>
    </InfoPage>
  );
}
