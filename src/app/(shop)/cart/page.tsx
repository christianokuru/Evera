import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState, SectionHead } from "@/components/store/bits";
import { buttonVariants } from "@/components/ui/button";
import { CartLineControls } from "@/features/cart/components/cart-line-controls";
import { FreeDeliveryBar } from "@/features/cart/components/free-delivery-bar";
import { cartSubtotal, getCurrentCartLines } from "@/features/cart/service";
import { ProductGrid } from "@/features/catalogue/components/product-card";
import { getAllProductCards } from "@/features/catalogue/repository";
import { getFreeDeliveryFrom } from "@/features/catalogue/service";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

async function Bag() {
  await connection(); // request-time only (no database at build time)
  const [lines, freeFrom, all] = await Promise.all([getCurrentCartLines(), getFreeDeliveryFrom(), getAllProductCards()]);
  if (!lines.length) {
    return (
      <EmptyState
        title="Your bag is empty"
        body="Begin with our most-loved essentials, or let the skin quiz choose for you."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/shop" className={buttonVariants()}>
              Shop the collection
            </Link>
            <Link href="/quiz" className={buttonVariants({ variant: "outline" })}>
              Take the skin quiz
            </Link>
          </div>
        }
      />
    );
  }
  const subtotal = cartSubtotal(lines);
  const blocked = lines.some((l) => !l.available);
  const inBag = new Set(lines.flatMap((l) => (l.kind === "variant" ? [l.productId] : [])));
  const suggestions = all.filter((p) => !inBag.has(p.id) && p.totalStock > 0 && p.step !== "body").slice(0, 4);

  return (
    <>
      <div className="grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-16">
        <ul className="border-t border-line" data-testid="cart-lines">
          {lines.map((l) => {
            const href = l.kind === "variant" ? `/product/${l.productSlug}` : `/rituals/${l.bundleSlug}`;
            return (
              <li key={l.itemId} className="flex gap-4 border-b border-line py-6 sm:gap-6">
                <Link href={href} className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-[18px] bg-mist sm:w-28">
                  {l.imageUrl ? <Image src={l.imageUrl} alt={l.name} fill sizes="112px" className="object-cover" /> : null}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-start justify-between gap-4">
                    <Link href={href} className="font-serif text-[21px] leading-tight hover:text-taupe">
                      {l.name}
                    </Link>
                    <span className="shrink-0 text-[15px]">{formatNaira(l.unitKobo * l.qty)}</span>
                  </div>
                  <p className="text-[13px] text-taupe">
                    {l.size} · {formatNaira(l.unitKobo)} each
                  </p>
                  {!l.available ? (
                    <p className="text-[13px] text-sale" role="alert">
                      {l.stock > 0 ? `Only ${l.stock} available. Please lower the quantity.` : "Sold out. Please remove it to continue."}
                    </p>
                  ) : l.stock <= 5 ? (
                    <p className="text-[13px] text-sale">Only {l.stock} left</p>
                  ) : null}
                  <div className="mt-auto pt-3">
                    <CartLineControls itemId={l.itemId} qty={l.qty} max={l.stock} name={l.name} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <aside className="flex flex-col gap-5 lg:sticky lg:top-28 lg:self-start">
          <FreeDeliveryBar subtotalKobo={subtotal} freeFromKobo={freeFrom} />
          <div className="panel p-6">
            <dl className="space-y-3 text-[15px]">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{formatNaira(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-taupe">
                <dt>Delivery</dt>
                <dd>Calculated at checkout</dd>
              </div>
            </dl>
            <p className="mt-3 text-[13px] text-taupe">Have a code? Add it at checkout.</p>
            {blocked ? (
              <p className="mt-5 rounded-[16px] bg-blush p-4 text-[14px]">Please update the items marked above before checking out.</p>
            ) : (
              <Link href="/checkout" className={`${buttonVariants({ size: "lg" })} mt-6 w-full`} data-testid="checkout-link">
                Checkout · {formatNaira(subtotal)}
              </Link>
            )}
            <p className="mt-4 text-center text-[12px] text-taupe">Secure payment by Paystack · Card, transfer or USSD</p>
          </div>
        </aside>
      </div>
      {suggestions.length ? (
        <section className="pt-24">
          <SectionHead eyebrow="Complete your ritual" title={<>You may also <em>love</em></>} />
          <ProductGrid products={suggestions} />
        </section>
      ) : null}
    </>
  );
}

export default function CartPage() {
  return (
    <div className="container-page">
      <header className="pt-10 pb-8 md:pt-14 md:pb-12">
        <p className="eyebrow">Your selection</p>
        <h1 className="display-lg mt-3">Your bag</h1>
      </header>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-[24px] bg-mist" />}>
        <Bag />
      </Suspense>
    </div>
  );
}
