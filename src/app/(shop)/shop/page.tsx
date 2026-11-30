import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/store/page-header";
import { ListingSkeleton } from "@/components/store/listing-skeleton";
import { ShopListing } from "@/features/catalogue/components/shop-listing";

export const metadata: Metadata = {
  title: "Shop luxury skincare for dark skin",
  description: "Shop Evéra serums, cleansers, moisturisers and SPF made for melanin-rich skin. Delivered across Nigeria, with complimentary delivery on larger orders.",
  alternates: { canonical: "/shop" },
};

async function Listing({ searchParams }: { searchParams: PageProps<"/shop">["searchParams"] }) {
  const sp = await searchParams;
  const params = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return <ShopListing base="/shop" params={params} />;
}

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <div className="container-page">
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Shop", path: "/shop" },
        ]}
        eyebrow="The collection"
        title={
          <>
            Everything, <em>quietly</em> effective.
          </>
        }
        lede="Gentle formulas with clinical percentages, made for melanin-rich skin and the Nigerian sun."
      />
      <Suspense fallback={<ListingSkeleton />}>
        <Listing searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
