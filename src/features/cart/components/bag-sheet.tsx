import "server-only";
import { connection } from "next/server";
import { getFreeDeliveryFrom } from "@/features/catalogue/service";
import { getCurrentCartLines } from "../service";
import { BagSheetView } from "./bag-view";

/** The bag icon in the header; opens the bag as a sheet (the /cart page still exists). */
export async function BagSheet({ className }: { className: string }) {
  await connection(); // request time only: no database during the build
  const [lines, freeFrom] = await Promise.all([getCurrentCartLines(), getFreeDeliveryFrom()]);
  return <BagSheetView serverLines={lines} freeFrom={freeFrom} className={className} />;
}
