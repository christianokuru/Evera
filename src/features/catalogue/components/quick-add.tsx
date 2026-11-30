"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useAddToBag } from "@/features/cart/components/use-add-to-bag";

/** One-tap add on cards when there's a single size; otherwise go choose. */
export function QuickAdd({ variantId, slug, name, priceKobo, single, soldOut }: { variantId: number | null; slug: string; name: string; priceKobo: number; single: boolean; soldOut: boolean }) {
  const { add, pending } = useAddToBag();
  const cls =
    "grid size-10 place-items-center rounded-full bg-ivory/95 text-espresso shadow-[var(--shadow-soft)] backdrop-blur transition-colors hover:bg-espresso hover:text-ivory disabled:opacity-60";
  if (soldOut || !variantId) return null;
  if (!single)
    return (
      <Link href={`/product/${slug}`} className={cls} aria-label={`Choose a size of ${name}`}>
        <Plus className="size-4" strokeWidth={1.5} />
      </Link>
    );
  return (
    <button type="button" className={cls} disabled={pending} aria-label={`Add ${name} to bag`} onClick={() => add([{ variantId, qty: 1 }], { id: String(variantId), name, priceKobo })}>
      <Plus className="size-4" strokeWidth={1.5} />
    </button>
  );
}
