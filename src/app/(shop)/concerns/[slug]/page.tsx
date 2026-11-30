import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ListingSkeleton } from "@/components/store/listing-skeleton";
import { PageHeader } from "@/components/store/page-header";
import { ShopListing } from "@/features/catalogue/components/shop-listing";
import { getConcern } from "@/features/catalogue/service";

export async function generateMetadata({ params }: PageProps<"/concerns/[slug]">): Promise<Metadata> {
  await connection();
  const c = await getConcern((await params).slug);
  if (!c) notFound();
  return {
    title: `${c.name}: skincare for melanin-rich skin`,
    description: `${c.blurb} Gentle, effective Evéra skincare for ${c.name.toLowerCase()}, delivered across Nigeria.`,
    alternates: { canonical: `/concerns/${c.slug}` },
  };
}

async function Content({ params, searchParams }: PageProps<"/concerns/[slug]">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const c = await getConcern(slug);
  if (!c) notFound();
  const q = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Concerns", path: "/concerns" },
          { name: c.name, path: `/concerns/${c.slug}` },
        ]}
        eyebrow="Shop by concern"
        title={c.name}
        lede={c.blurb}
      />
      <ShopListing base={`/concerns/${c.slug}`} params={q} fixed={{ concern: c.slug }} />
    </>
  );
}

export default function ConcernPage(props: PageProps<"/concerns/[slug]">) {
  return (
    <div className="container-page">
      <Suspense fallback={<div className="pt-28"><ListingSkeleton /></div>}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}
