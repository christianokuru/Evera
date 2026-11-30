"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "cn";
import { toast } from "@/components/shared/toast";
import { Price } from "@/components/store/bits";
import { Button } from "@/components/ui/button";
import { useAddToBag } from "@/features/cart/components/use-add-to-bag";
import { notifyMe } from "@/features/growth/actions";
import { track } from "@/lib/analytics";
import { formatNaira } from "@/lib/money";

type Variant = { id: number; name: string; sku: string; priceKobo: number; compareAtKobo: number | null; stock: number };

const LOW = 5;

export function BuyBox({ productName, variants, freeFromKobo }: { productName: string; variants: Variant[]; freeFromKobo: number | null }) {
  const firstInStock = variants.find((v) => v.stock > 0) ?? variants[0];
  const [variantId, setVariantId] = useState(firstInStock?.id);
  const [qty, setQty] = useState(1);
  const { add, pending } = useAddToBag();
  const mainBtn = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  const v = variants.find((x) => x.id === variantId) ?? firstInStock;
  const soldOut = !v || v.stock <= 0;

  useEffect(() => {
    if (v) track("view_item", { value: v.priceKobo / 100, items: [{ item_id: v.sku, item_name: productName, item_variant: v.name, price: v.priceKobo / 100, quantity: 1 }] });
    // Only on first view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sticky phone bar once the main button scrolls away. Lifts the WhatsApp button + consent banner.
  useEffect(() => {
    const el = mainBtn.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const small = window.matchMedia("(max-width: 767px)").matches;
    document.documentElement.style.setProperty("--bottom-bar", showBar && small ? "76px" : "0px");
    return () => document.documentElement.style.setProperty("--bottom-bar", "0px");
  }, [showBar]);

  if (!v) return <p className="text-taupe">This product is not available right now.</p>;
  const maxQty = Math.max(1, Math.min(10, v.stock));
  const onAdd = () => add([{ variantId: v.id, qty }], { id: v.sku, name: productName, variant: v.name, priceKobo: v.priceKobo });

  return (
    <div className="flex flex-col gap-6">
      <Price kobo={v.priceKobo} compareAtKobo={v.compareAtKobo} className="text-[22px]" />

      {variants.length > 1 ? (
        <fieldset>
          <legend className="eyebrow mb-3">Size</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-pressed={x.id === v.id}
                onClick={() => {
                  setVariantId(x.id);
                  setQty(1);
                }}
                className={cn("chip h-11 px-5", x.stock <= 0 && "text-taupe line-through decoration-taupe/50")}
              >
                {x.name} · {formatNaira(x.priceKobo)}
              </button>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="text-[14px] text-taupe">{v.name}</p>
      )}

      {soldOut ? (
        <NotifyForm variantId={v.id} />
      ) : (
        <>
          {v.stock <= LOW ? <p className="text-[14px] text-sale">Only {v.stock} left. Small batches sell out quickly.</p> : null}
          <div ref={mainBtn} className="flex gap-3">
            <div className="flex h-14 items-center rounded-full border border-line bg-cream">
              <button type="button" aria-label="Decrease quantity" className="grid size-12 place-items-center disabled:opacity-30" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
                <Minus className="size-4" strokeWidth={1.4} />
              </button>
              <span className="w-6 text-center tabular-nums" aria-live="polite" aria-label={`Quantity ${qty}`}>
                {qty}
              </span>
              <button type="button" aria-label="Increase quantity" className="grid size-12 place-items-center disabled:opacity-30" disabled={qty >= maxQty} onClick={() => setQty((q) => Math.min(maxQty, q + 1))}>
                <Plus className="size-4" strokeWidth={1.4} />
              </button>
            </div>
            <Button size="lg" className="min-w-0 flex-1 px-5" disabled={pending} onClick={onAdd} data-testid="add-to-bag">
              {pending ? "Adding…" : "Add to bag"}
              {!pending ? <span className="hidden sm:inline">· {formatNaira(v.priceKobo * qty)}</span> : null}
            </Button>
          </div>
        </>
      )}

      {freeFromKobo ? <p className="text-[13px] text-taupe">Complimentary delivery on orders over {formatNaira(freeFromKobo)}. Secure payment with Paystack.</p> : null}

      {!soldOut ? (
        <div
          data-testid="sticky-bar"
          aria-hidden={!showBar}
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ivory/95 px-4 pt-3 pb-safe backdrop-blur transition-transform duration-300 md:hidden",
            showBar ? "translate-y-0" : "pointer-events-none invisible translate-y-full",
          )}
        >
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-[17px] leading-tight">{productName}</p>
              <p className="text-[12px] text-taupe">
                {v.name} · {formatNaira(v.priceKobo)}
              </p>
            </div>
            <Button disabled={pending} onClick={onAdd} tabIndex={showBar ? 0 : -1}>
              {pending ? "Adding…" : "Add to bag"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NotifyForm({ variantId }: { variantId: number }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  if (done) return <p className="rounded-[20px] bg-cream p-5 text-[15px]">Thank you. We&rsquo;ll email you the moment it&rsquo;s back.</p>;
  return (
    <form
      className="rounded-[24px] bg-cream p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const email = String(new FormData(e.currentTarget).get("email") ?? "");
        start(async () => {
          const r = await notifyMe(email, variantId);
          if (r.ok) setDone(true);
          else toast(r.error, "error");
        });
      }}
    >
      <p className="font-serif text-[22px]">Sold out, for now.</p>
      <p className="mt-1 text-[14px] text-taupe">Leave your email and we&rsquo;ll tell you when it&rsquo;s back.</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="notify-email" className="sr-only">
          Email address
        </label>
        <input id="notify-email" name="email" type="email" required autoComplete="email" placeholder="Your email" className="field flex-1" />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving" : "Notify me"}
        </Button>
      </div>
    </form>
  );
}
