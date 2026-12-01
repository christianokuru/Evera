"use client";

import { useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { addItemsToBag } from "./bag-store";

type Item = { variantId?: number; bundleId?: number; qty: number };
type TrackInfo = { id: string; name: string; variant?: string; priceKobo: number };

/** Add to bag: the bag sheet slides open at once; analytics; guarded against double taps. */
export function useAddToBag() {
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  async function add(items: Item[], info?: TrackInfo) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      const r = await addItemsToBag(items, info?.name);
      if (r.ok && info) {
        const qty = items.reduce((n, i) => n + i.qty, 0);
        track("add_to_cart", {
          value: (info.priceKobo * qty) / 100,
          items: [{ item_id: info.id, item_name: info.name, item_variant: info.variant, price: info.priceKobo / 100, quantity: qty }],
        });
      }
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return { add, pending };
}
