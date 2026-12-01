import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Price } from "@/components/store/bits";
import { PageHeader } from "@/components/store/page-header";
import { BundleAdd } from "@/features/catalogue/components/bundle-add";
import { getBundle } from "@/features/catalogue/service";
import { JsonLd } from "@/lib/json-ld";
import { formatNaira } from "@/lib/money";
import { siteConfig } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/rituals/[slug]">): Promise<Metadata> {
  await connection();
  const b = await getBundle((await params).slug);
  if (!b) notFound();
  return {
    title: `${b.name}: ${b.tagline}`,
    description: `${b.description} Save ${formatNaira(b.valueKobo - b.priceKobo)} on the full routine.`,
    alternates: { canonical: `/rituals/${b.slug}` },
    openGraph: { images: b.imageUrl ? [b.imageUrl] : undefined },
  };
}

async function Ritual({ params }: { params: PageProps<"/rituals/[slug]">["params"] }) {
  const b = await getBundle((await params).slug);
  if (!b) notFound();
  const save = b.valueKobo - b.priceKobo;
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: b.name,
          description: b.description,
          image: b.imageUrl ? `${siteConfig.url}${b.imageUrl}` : undefined,
          brand: { "@type": "Brand", name: siteConfig.name },
          offers: {
            "@type": "Offer",
            price: (b.priceKobo / 100).toFixed(2),
            priceCurrency: "NGN",
            availability: b.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            url: `${siteConfig.url}/rituals/${b.slug}`,
          },
        }}
      />
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Rituals", path: "/rituals" },
          { name: b.name, path: `/rituals/${b.slug}` },
        ]}
      />
      <div className="grid gap-10 md:grid-cols-2 md:gap-16">
        <div className="card-photo relative aspect-[4/5] md:sticky md:top-28 md:self-start">
          {b.imageUrl ? <Image src={b.imageUrl} alt={b.name} fill loading="eager" fetchPriority="high" sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" /> : null}
        </div>
        <div>
          <p className="eyebrow">{b.items.length}-step ritual</p>
          <h1 className="display-md mt-3">{b.name}</h1>
          <p className="lede mt-4">{b.description}</p>
          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            <Price kobo={b.priceKobo} compareAtKobo={b.valueKobo} className="text-[22px]" />
            {save > 0 ? <span className="text-[14px] text-taupe">You save {formatNaira(save)}</span> : null}
          </div>
          <div className="mt-7">
            <BundleAdd bundleId={b.id} name={b.name} priceKobo={b.priceKobo} available={b.available} />
          </div>
          <ol className="mt-12 border-t border-line">
            {b.items.map((it, i) => (
              <li key={it.variantId} className="flex items-center gap-4 border-b border-line py-4">
                <span className="eyebrow w-6">0{i + 1}</span>
                <span className="relative size-16 shrink-0 overflow-hidden rounded-[14px] bg-mist">
                  {it.imageUrl ? <Image src={it.imageUrl} alt="" fill sizes="64px" className="object-cover" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <Link href={`/product/${it.productSlug}`} className="link-underline font-serif text-[20px] leading-tight">
                    {it.productName}
                  </Link>
                  <span className="block text-[13px] text-taupe">
                    {it.size}
                    {it.qty > 1 ? ` × ${it.qty}` : ""}
                    {it.stock < it.qty ? " · sold out" : ""}
                  </span>
                </span>
                <span className="text-[14px] text-taupe line-through decoration-taupe/40">{formatNaira(it.priceKobo * it.qty)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </>
  );
}

export default function RitualPage({ params }: PageProps<"/rituals/[slug]">) {
  return (
    <div className="container-page">
      <Suspense fallback={<div className="mt-28 h-96 animate-pulse rounded-[28px] bg-mist" />}>
        <Ritual params={params} />
      </Suspense>
    </div>
  );
}
