import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/store/bits";
import { buttonVariants } from "@/components/ui/button";
import { getProfile, listAddresses } from "@/features/account/repository";
import { getSession } from "@/features/auth/session";
import { cartSubtotal, getCurrentCartLines } from "@/features/cart/service";
import { getZones } from "@/features/catalogue/repository";
import { CheckoutForm } from "@/features/checkout/components/checkout-form";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

async function Checkout() {
  await connection(); // request-time only (no database at build time)
  const [lines, zones, session] = await Promise.all([getCurrentCartLines(), getZones(), getSession()]);
  if (!lines.length) {
    return (
      <EmptyState
        title="Your bag is empty"
        body="Add something beautiful first."
        action={
          <Link href="/shop" className={buttonVariants()}>
            Shop the collection
          </Link>
        }
      />
    );
  }
  if (lines.some((l) => !l.available)) {
    return (
      <EmptyState
        title="Your bag needs a quick update"
        body="Something in your bag has just sold out or has less stock than you chose."
        action={
          <Link href="/cart" className={buttonVariants()}>
            Review my bag
          </Link>
        }
      />
    );
  }
  const signedIn = !!session?.user.emailVerified;
  const [addresses, profile] = signedIn ? await Promise.all([listAddresses(session!.user.id), getProfile(session!.user.id)]) : [[], null];
  const count = lines.reduce((n, l) => n + l.qty, 0);

  return (
    <>
      <details className="mb-10 rounded-[24px] bg-cream p-5 lg:mb-12" open={count <= 3}>
        <summary className="flex cursor-pointer list-none items-center justify-between text-[14px] [&::-webkit-details-marker]:hidden">
          <span>
            Your order · {count} {count === 1 ? "item" : "items"}
          </span>
          <span>{formatNaira(cartSubtotal(lines))}</span>
        </summary>
        <ul className="mt-4 flex flex-col gap-3">
          {lines.map((l) => (
            <li key={l.itemId} className="flex items-center gap-4">
              <span className="relative size-14 shrink-0 overflow-hidden rounded-[12px] bg-mist">
                {l.imageUrl ? <Image src={l.imageUrl} alt="" fill sizes="56px" className="object-cover" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-serif text-[18px] leading-tight">{l.name}</span>
                <span className="text-[12px] text-taupe">
                  {l.size} × {l.qty}
                </span>
              </span>
              <span className="text-[14px]">{formatNaira(l.unitKobo * l.qty)}</span>
            </li>
          ))}
        </ul>
      </details>
      <CheckoutForm
        zones={zones.map((z) => ({ id: z.id, name: z.name, areas: z.areas, etaText: z.etaText, fee: z.feeKobo ? formatNaira(z.feeKobo) : "Complimentary" }))}
        addresses={addresses.map((a) => ({ id: a.id, label: a.label, recipient: a.recipient, phone: a.phone, line1: a.line1, city: a.city, state: a.state, zoneId: a.zoneId, isDefault: a.isDefault }))}
        defaults={{ email: session?.user.email ?? "", name: session?.user.name ?? "", phone: profile?.phone ?? "" }}
        signedIn={signedIn}
        analytics={{
          value: cartSubtotal(lines) / 100,
          items: lines.map((l) => ({ item_id: l.kind === "variant" ? String(l.variantId) : `bundle-${l.bundleId}`, item_name: l.name, item_variant: l.size, price: l.unitKobo / 100, quantity: l.qty })),
        }}
      />
    </>
  );
}

export default function CheckoutPage() {
  return (
    <div className="container-page">
      <header className="pt-10 pb-8 md:pt-14 md:pb-12">
        <p className="eyebrow">Secure checkout</p>
        <h1 className="display-lg mt-3">Almost yours.</h1>
        <p className="mt-3 text-[14px] text-taupe">
          Have an account?{" "}
          <Link href="/sign-in?next=/checkout" className="text-espresso underline decoration-gold underline-offset-4">
            Sign in
          </Link>{" "}
          for saved addresses, or continue as a guest.
        </p>
      </header>
      <Suspense fallback={<div className="h-[600px] animate-pulse rounded-[24px] bg-mist" />}>
        <Checkout />
      </Suspense>
    </div>
  );
}
