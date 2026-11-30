import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/store/bits";
import { PageHeader } from "@/components/store/page-header";
import { BundleCard } from "@/features/catalogue/components/bundle-card";
import { getBundles } from "@/features/catalogue/repository";
import { aos } from "@/lib/aos";

export const metadata: Metadata = {
  title: "Skincare ritual sets",
  description: "Complete Evéra skincare routines for dark spots, dryness and breakouts, priced below the cost of each product. Delivered across Nigeria.",
  alternates: { canonical: "/rituals" },
};

async function List() {
  await connection();
  const bundles = await getBundles();
  if (!bundles.length) return <EmptyState title="New rituals are coming" body="In the meantime, the skin quiz can build one around you." />;
  return (
    <div className="grid gap-x-6 gap-y-12 md:grid-cols-3">
      {bundles.map((b, i) => (
        <div key={b.id} {...aos(i % 3)}>
          <BundleCard b={b} />
        </div>
      ))}
    </div>
  );
}

export default function RitualsPage() {
  return (
    <div className="container-page">
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Rituals", path: "/rituals" },
        ]}
        eyebrow="Ritual sets"
        title={
          <>
            Complete routines, <em>considered.</em>
          </>
        }
        lede="Every step chosen to work together, and priced below the cost of each piece on its own."
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[24px] bg-mist" />}>
        <List />
      </Suspense>
    </div>
  );
}
