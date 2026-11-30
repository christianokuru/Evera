"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";

/** Fires the purchase event once per order (survives reloads). */
export function PurchaseTracker({ number, value, items }: { number: string; value: number; items: { item_id: string; item_name: string; price: number; quantity: number }[] }) {
  useEffect(() => {
    const key = `ev_purchase_${number}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {}
    track("purchase", { transaction_id: number, value, items });
  }, [number, value, items]);
  return null;
}

/** While a payment is still settling, check again a few times. */
export function RefreshSoon({ seconds = 4, max = 6 }: { seconds?: number; max?: number }) {
  const router = useRouter();
  useEffect(() => {
    const key = "ev_refresh_count";
    const n = Number(sessionStorage.getItem(key) ?? 0);
    if (n >= max) return;
    const t = setTimeout(() => {
      sessionStorage.setItem(key, String(n + 1));
      router.refresh();
    }, seconds * 1000);
    return () => clearTimeout(t);
  }, [router, seconds, max]);
  return null;
}
