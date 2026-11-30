"use client";

import { useRef, useTransition } from "react";
import { openSheet } from "@/components/shared/sheet";
import { toast } from "@/components/shared/toast";
import { track } from "@/lib/analytics";
import { addToBag } from "../actions";

type Item = { variantId?: number; bundleId?: number; qty: number };
type TrackInfo = { id: string; name: string; variant?: string; priceKobo: number };

/** Add to bag, then slide the bag sheet open; analytics and protection against double taps. */
export function useAddToBag() {
  const [pending, start] = useTransition();
  const busy = useRef(false);
  function add(items: Item[], info?: TrackInfo) {
    if (busy.current) return;
    busy.current = true;
    start(async () => {
      try {
        const r = await addToBag(items);
        if (r.ok) {
          // Show the bag straight away: what's in it, the free-delivery progress and Checkout.
          openSheet("bag");
          if (r.message && r.message !== "Added to your bag") toast(r.message);
          if (info) {
            const qty = items.reduce((n, i) => n + i.qty, 0);
            track("add_to_cart", {
              value: (info.priceKobo * qty) / 100,
              items: [{ item_id: info.id, item_name: info.name, item_variant: info.variant, price: info.priceKobo / 100, quantity: qty }],
            });
          }
        } else toast(r.error, "error");
      } finally {
        busy.current = false;
      }
    });
  }
  return { add, pending };
}
