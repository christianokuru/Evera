"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { Sheet } from "@/components/shared/sheet";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { formatNaira } from "@/lib/money";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cartCount, cartSubtotal, lineHref, lineMax, type CartLine } from "../types";
import { changeQty, refreshBag, removeLine, useBag, type Adding } from "./bag-store";
import { FreeDeliveryBar } from "./free-delivery-bar";

/* ───────────── Lines ───────────── */

function QtyControls({ line, size }: { line: CartLine; size: "sm" | "md" }) {
  const max = lineMax(line);
  const btn = size === "sm" ? "size-10" : "size-11";
  return (
    <div className="flex items-center gap-4">
      <div className="flex items-center rounded-full border border-line bg-cream">
        <button type="button" aria-label={`Decrease ${line.name}`} className={cn("grid place-items-center disabled:opacity-30", btn)} disabled={line.qty <= 1} onClick={() => changeQty(line.itemId, line.qty - 1)}>
          <Minus className="size-3.5" strokeWidth={1.4} />
        </button>
        <span className="w-6 text-center text-[14px] tabular-nums" data-testid="line-qty" aria-live="polite">
          {line.qty}
        </span>
        <button type="button" aria-label={`Increase ${line.name}`} className={cn("grid place-items-center disabled:opacity-30", btn)} disabled={line.qty >= max} onClick={() => changeQty(line.itemId, line.qty + 1)}>
          <Plus className="size-3.5" strokeWidth={1.4} />
        </button>
      </div>
      <button type="button" className="py-2 text-[12px] tracking-[0.16em] text-taupe uppercase underline-offset-4 hover:text-espresso hover:underline" onClick={() => removeLine(line.itemId)} aria-label={`Remove ${line.name}`}>
        Remove
      </button>
    </div>
  );
}

function StockNote({ line, className }: { line: CartLine; className?: string }) {
  if (!line.sellable) return <p className={cn("text-sale", className)} role="alert">No longer available. Please remove it to continue.</p>;
  if (line.stock < line.qty)
    return (
      <p className={cn("text-sale", className)} role="alert">
        {line.stock > 0 ? `Only ${line.stock} available. Please lower the quantity.` : "Sold out. Please remove it to continue."}
      </p>
    );
  if (line.stock <= 5) return <p className={cn("text-sale", className)}>Only {line.stock} left</p>;
  return null;
}

function AddingRow({ adding, compact }: { adding: Adding; compact: boolean }) {
  return (
    <li className={cn("flex items-center gap-4 border-b border-line", compact ? "py-5" : "py-6")} data-testid="bag-adding" aria-live="polite">
      <span className={cn("aspect-[4/5] shrink-0 animate-pulse rounded-[16px] bg-mist", compact ? "w-20" : "w-24 sm:w-28")} />
      <span className="text-[14px] text-taupe">Adding {adding.name}…</span>
    </li>
  );
}

export function BagLines({ lines, adding, compact, testId }: { lines: CartLine[]; adding: Adding | null; compact: boolean; testId?: string }) {
  return (
    <ul className="border-t border-line" data-testid={testId}>
      {adding ? <AddingRow adding={adding} compact={compact} /> : null}
      {lines.map((l) => {
        const href = lineHref(l);
        return (
          <li key={l.itemId} className={cn("flex gap-4 border-b border-line", compact ? "py-5" : "py-6 sm:gap-6")}>
            <Link href={href} className={cn("relative aspect-[4/5] shrink-0 overflow-hidden bg-mist", compact ? "w-20 rounded-[16px]" : "w-24 rounded-[18px] sm:w-28")}>
              {l.imageUrl ? <Image src={l.imageUrl} alt={l.name} fill sizes={compact ? "80px" : "112px"} className="object-cover" /> : null}
            </Link>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-start justify-between gap-3">
                <Link href={href} className={cn("font-serif leading-tight hover:text-taupe", compact ? "text-[19px]" : "text-[21px]")}>
                  {l.name}
                </Link>
                <span className={cn("shrink-0 tabular-nums", compact ? "text-[14px]" : "text-[15px]")}>{formatNaira(l.unitKobo * l.qty)}</span>
              </div>
              <p className={cn("text-taupe", compact ? "text-[12px]" : "text-[13px]")}>
                {l.size}
                {compact ? null : <> · {formatNaira(l.unitKobo)} each</>}
              </p>
              <StockNote line={l} className={compact ? "text-[12px]" : "text-[13px]"} />
              <div className="mt-auto pt-2">
                <QtyControls line={l} size={compact ? "sm" : "md"} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const blocked = (lines: CartLine[]) => lines.some((l) => !l.sellable || l.stock < l.qty);

function EmptyBag({ compact }: { compact: boolean }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-4 text-center", compact ? "h-full pb-10" : "rounded-[28px] bg-cream px-6 py-16")}>
      <p className={cn("font-serif leading-tight font-light", compact ? "text-[26px]" : "text-[32px]")}>
        Your bag is <em>empty</em>
      </p>
      <p className="max-w-[30ch] text-[14px] text-taupe">Begin with our most-loved essentials, or let the skin quiz choose for you.</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Link href="/shop" className={buttonVariants({ size: compact ? "sm" : "default" })}>
          Shop the collection
        </Link>
        <Link href="/quiz" className={buttonVariants({ size: compact ? "sm" : "default", variant: "outline" })}>
          Take the skin quiz
        </Link>
      </div>
    </div>
  );
}

/* ───────────── Sheet (header) ───────────── */

export function BagSheetView({ serverLines, freeFrom, className }: { serverLines: CartLine[]; freeFrom: number | null; className: string }) {
  const { lines, adding, saving } = useBag(serverLines);
  // The header stays put between pages, so re-check the bag after each page change
  // (an order just paid, a reorder, signing in on another tab…).
  const pathname = usePathname();
  useEffect(() => {
    void refreshBag();
  }, [pathname]);
  const count = cartCount(lines);
  const subtotal = cartSubtotal(lines);
  const isEmpty = !lines.length && !adding;

  return (
    <Sheet
      name="bag"
      href="/cart"
      title="Your bag"
      testId="bag"
      triggerLabel={`Bag, ${count} ${count === 1 ? "item" : "items"}`}
      triggerClassName={className}
      trigger={
        <>
          <ShoppingBag className="size-[19px]" strokeWidth={1.4} />
          {count > 0 ? (
            <span data-testid="bag-count" className="absolute top-1.5 right-1 grid min-w-[18px] place-items-center rounded-full bg-espresso px-1 text-[10px] leading-[18px] text-ivory">
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
        </>
      }
      footer={
        lines.length ? (
          <div className="flex flex-col gap-4">
            <FreeDeliveryBar subtotalKobo={subtotal} freeFromKobo={freeFrom} />
            <div className="flex items-baseline justify-between text-[15px]">
              <span>Subtotal</span>
              <span data-testid="sheet-subtotal" className="tabular-nums">
                {formatNaira(subtotal)}
              </span>
            </div>
            {blocked(lines) ? (
              <p className="rounded-[16px] bg-blush p-3 text-[13px]">Please update the items marked above before checking out.</p>
            ) : (
              <Link href="/checkout" aria-disabled={saving || undefined} className={cn(buttonVariants({ size: "lg" }), "w-full", saving && "pointer-events-none opacity-70")} data-testid="sheet-checkout">
                Checkout · {formatNaira(subtotal)}
              </Link>
            )}
            <p className="text-center text-[12px] text-taupe">
              Delivery and codes at checkout ·{" "}
              <Link href="/cart" className="underline decoration-gold underline-offset-4">
                View full bag
              </Link>
            </p>
          </div>
        ) : null
      }
    >
      {isEmpty ? <EmptyBag compact /> : <BagLines lines={lines} adding={adding} compact />}
    </Sheet>
  );
}

/* ───────────── /cart page ───────────── */

export function BagPageView({ serverLines, freeFrom }: { serverLines: CartLine[]; freeFrom: number | null }) {
  const { lines, adding, saving } = useBag(serverLines);
  if (!lines.length && !adding) return <EmptyBag compact={false} />;
  const subtotal = cartSubtotal(lines);
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-16">
      <BagLines lines={lines} adding={adding} compact={false} testId="cart-lines" />
      <aside className="flex flex-col gap-5 lg:sticky lg:top-28 lg:self-start">
        <FreeDeliveryBar subtotalKobo={subtotal} freeFromKobo={freeFrom} />
        <div className="panel p-6">
          <dl className="space-y-3 text-[15px]">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatNaira(subtotal)}</dd>
            </div>
            <div className="flex justify-between text-taupe">
              <dt>Delivery</dt>
              <dd>Calculated at checkout</dd>
            </div>
          </dl>
          <p className="mt-3 text-[13px] text-taupe">Have a code? Add it at checkout.</p>
          {blocked(lines) ? (
            <p className="mt-5 rounded-[16px] bg-blush p-4 text-[14px]">Please update the items marked above before checking out.</p>
          ) : (
            <Link href="/checkout" aria-disabled={saving || undefined} className={cn(buttonVariants({ size: "lg" }), "mt-6 w-full", saving && "pointer-events-none opacity-70")} data-testid="checkout-link">
              Checkout · {formatNaira(subtotal)}
            </Link>
          )}
          <p className="mt-4 text-center text-[12px] text-taupe">Secure payment by Paystack · Card, transfer or USSD</p>
        </div>
      </aside>
    </div>
  );
}
