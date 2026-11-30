import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ListingSkeleton } from "@/components/store/listing-skeleton";
import { PageHeader } from "@/components/store/page-header";
import { ShopListing } from "@/features/catalogue/components/shop-listing";
import { getCategory } from "@/features/catalogue/service";

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  await connection();
  const c = await getCategory((await params).slug);
  if (!c) notFound();
  return {
    title: `${c.name} for melanin-rich skin`,
    description: `${c.description} Shop Evéra ${c.name.toLowerCase()} online with delivery across Nigeria.`,
    alternates: { canonical: `/category/${c.slug}` },
  };
}

async function Content({ params, searchParams }: PageProps<"/category/[slug]">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const c = await getCategory(slug);
  if (!c) notFound();
  const q = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Shop", path: "/shop" },
          { name: c.name, path: `/category/${c.slug}` },
        ]}
        eyebrow="Category"
        title={c.name}
        lede={c.description}
      />
      <ShopListing base={`/category/${c.slug}`} params={q} fixed={{ category: c.slug }} />
    </>
  );
}

export default function CategoryPage(props: PageProps<"/category/[slug]">) {
  return (
    <div className="container-page">
      <Suspense fallback={<div className="pt-28"><ListingSkeleton /></div>}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}
