"use client";

import { useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { toast, toastResult } from "@/components/shared/toast";
import { setBagQty } from "../actions";

export function CartLineControls({ itemId, qty, max, name }: { itemId: number; qty: number; max: number; name: string }) {
  const [pending, start] = useTransition();
  const set = (q: number) =>
    start(async () => {
      const r = await setBagQty(itemId, q);
      if (r.ok && q === 0) toast(`${name} removed`);
      else if (!r.ok || r.message) toastResult(r);
    });
  return (
    <div className="flex items-center gap-4" aria-busy={pending}>
      <div className="flex h-10 items-center rounded-full border border-line bg-cream">
        <button type="button" aria-label={`Decrease ${name}`} className="grid size-10 place-items-center disabled:opacity-30" disabled={pending || qty <= 1} onClick={() => set(qty - 1)}>
          <Minus className="size-3.5" strokeWidth={1.4} />
        </button>
        <span className="w-5 text-center text-[14px] tabular-nums" data-testid="line-qty">
          {qty}
        </span>
        <button type="button" aria-label={`Increase ${name}`} className="grid size-10 place-items-center disabled:opacity-30" disabled={pending || qty >= Math.min(10, Math.max(max, 1))} onClick={() => set(qty + 1)}>
          <Plus className="size-3.5" strokeWidth={1.4} />
        </button>
      </div>
      <button type="button" className="text-[12px] tracking-[0.16em] text-taupe uppercase underline-offset-4 hover:text-espresso hover:underline disabled:opacity-40" disabled={pending} onClick={() => set(0)}>
        Remove
      </button>
    </div>
  );
}
