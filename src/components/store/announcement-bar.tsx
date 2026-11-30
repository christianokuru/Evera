import { connection } from "next/server";
import { getSettings } from "@/features/catalogue/repository";
import { getFreeDeliveryFrom } from "@/features/catalogue/service";
import { formatNaira } from "@/lib/money";

/** Thin espresso band: admin banner text, else the free-delivery promise. */
export async function AnnouncementBar() {
  await connection();
  const [settings, freeFrom] = await Promise.all([getSettings(), getFreeDeliveryFrom()]);
  const fallback = freeFrom ? `Complimentary delivery on orders over ${formatNaira(freeFrom)}` : "Delivered across Nigeria";
  const desktop = settings.bannerDesktop || `${fallback} · Lagos in 1–2 working days`;
  const mobile = settings.bannerMobile || fallback;
  return (
    <div className="bg-espresso text-ivory">
      <p className="container-page py-2.5 text-center text-[10.5px] tracking-[0.24em] uppercase">
        <span className="md:hidden">{mobile}</span>
        <span className="hidden md:inline">{desktop}</span>
      </p>
    </div>
  );
}

export function AnnouncementFallback() {
  return <div className="h-[37px] bg-espresso" />;
}
