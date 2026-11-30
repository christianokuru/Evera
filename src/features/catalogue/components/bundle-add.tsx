"use client";

import { Button } from "@/components/ui/button";
import { useAddToBag } from "@/features/cart/components/use-add-to-bag";

export function BundleAdd({ bundleId, name, priceKobo, available }: { bundleId: number; name: string; priceKobo: number; available: boolean }) {
  const { add, pending } = useAddToBag();
  if (!available) return <p className="rounded-[20px] bg-cream p-5 text-[15px]">One of the products in this ritual is sold out right now. Each piece is still available on its own where in stock.</p>;
  return (
    <Button size="lg" className="w-full sm:w-auto" disabled={pending} onClick={() => add([{ bundleId, qty: 1 }], { id: `bundle-${bundleId}`, name, priceKobo })}>
      {pending ? "Adding…" : "Add the ritual to bag"}
    </Button>
  );
}
