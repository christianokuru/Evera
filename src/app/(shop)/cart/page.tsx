import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SectionHead } from "@/components/store/bits";
import { BagPageView } from "@/features/cart/components/bag-view";
import { getCurrentBag } from "@/features/cart/service";
import { ProductGrid } from "@/features/catalogue/components/product-card";
import { getAllProductCards } from "@/features/catalogue/repository";
import { getFreeDeliveryFrom } from "@/features/catalogue/service";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

async function Bag() {
  await connection(); // request-time only (no database at build time)
  const [bag, freeFrom, all] = await Promise.all([getCurrentBag(), getFreeDeliveryFrom(), getAllProductCards()]);
  const { lines } = bag;
  const inBag = new Set(lines.flatMap((l) => (l.kind === "variant" ? [l.productId] : [])));
  const suggestions = lines.length ? all.filter((p) => !inBag.has(p.id) && p.totalStock > 0 && p.step !== "body").slice(0, 4) : [];

  return (
    <>
      <BagPageView server={bag} freeFrom={freeFrom} />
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
