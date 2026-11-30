import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/store/bits";
import { buttonVariants } from "@/components/ui/button";
import { SignedOut } from "@/features/account/components/signed-out";
import { favouriteIds } from "@/features/account/repository";
import { getCustomer } from "@/features/account/session";
import { ProductGrid } from "@/features/catalogue/components/product-card";
import { getProductCardsByIds } from "@/features/catalogue/repository";

export const metadata: Metadata = { title: "Favourites" };

async function Favourites() {
  const me = await getCustomer();
  if (!me) return <SignedOut next="/account/favourites" />;
  const products = await getProductCardsByIds(await favouriteIds(me.id));
  if (!products.length)
    return (
      <EmptyState
        title="Nothing saved yet"
        body="Tap the heart on any product to keep it here."
        action={
          <Link href="/shop" className={buttonVariants()}>
            Discover the collection
          </Link>
        }
      />
    );
  return <ProductGrid products={products} />;
}

export default function FavouritesPage() {
  return (
    <>
      <h1 className="display-md mb-8">Favourites</h1>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-[24px] bg-mist" />}>
        <Favourites />
      </Suspense>
    </>
  );
}
