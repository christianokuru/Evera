import "server-only";
import { connection } from "next/server";
import { getFreeDeliveryFrom } from "@/features/catalogue/service";
import { getCurrentBag } from "../service";
import { BagSheetView } from "./bag-view";

/** The bag icon in the header; opens the bag as a sheet (the /cart page still exists). */
export async function BagSheet({ className }: { className: string }) {
  await connection(); // request time only: no database during the build
  const [bag, freeFrom] = await Promise.all([getCurrentBag(), getFreeDeliveryFrom()]);
  return <BagSheetView server={bag} freeFrom={freeFrom} className={className} />;
}
