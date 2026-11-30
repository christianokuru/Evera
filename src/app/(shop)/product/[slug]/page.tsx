import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SectionHead, Stars } from "@/components/store/bits";
import { PageHeader } from "@/components/store/page-header";
import { FavouriteButton } from "@/features/account/components/favourite-button";
import { isFavourite } from "@/features/account/repository";
import { getSession } from "@/features/auth/session";
import { BuyBox } from "@/features/catalogue/components/buy-box";
import { ProductGallery } from "@/features/catalogue/components/product-gallery";
import { ProductGrid } from "@/features/catalogue/components/product-card";
import { getAllProductCards, getProduct, getZones } from "@/features/catalogue/repository";
import { getFreeDeliveryFrom } from "@/features/catalogue/service";
import { ReviewForm } from "@/features/reviews/components/review-form";
import { formatDate } from "@/lib/format";
import { JsonLd } from "@/lib/json-ld";
import { formatNaira } from "@/lib/money";
import { siteConfig } from "@/lib/site";
import { SKIN_TYPE_LABEL, STEP_LABEL, isSkinType, type Step } from "@/lib/skin";
import { aos } from "@/lib/aos";

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  await connection();
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const title = p.seoTitle || `${p.name} | ${STEP_LABEL[p.step as Step] ?? "Skincare"} for melanin-rich skin`;
  const description = p.seoDescription || `${p.tagline} ${p.keyIngredients}. ${formatNaira(p.fromKobo)}, delivered across Nigeria.`;
  return {
    title,
    description,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title, description, type: "website", images: p.images[0] ? [{ url: p.images[0].url, alt: p.images[0].alt }] : undefined },
  };
}

async function FavouriteSlot({ productId }: { productId: number }) {
  const session = await getSession();
  const signedIn = !!session?.user.emailVerified;
  const fav = signedIn ? await isFavourite(session!.user.id, productId) : false;
  return <FavouriteButton productId={productId} initial={fav} signedIn={signedIn} />;
}

async function ReviewSlot({ productId, slug }: { productId: number; slug: string }) {
  const session = await getSession();
  return <ReviewForm productId={productId} slug={slug} signedIn={!!session?.user.emailVerified} />;
}

function Detail({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between py-5 text-[12px] tracking-[0.2em] uppercase [&::-webkit-details-marker]:hidden">
        {title}
        <span className="text-[18px] font-light transition-transform group-open:rotate-45" aria-hidden="true">
          +
        </span>
      </summary>
      <div className="pb-6 text-[15px] leading-relaxed text-espresso/90">{children}</div>
    </details>
  );
}

async function Product({ params }: { params: PageProps<"/product/[slug]">["params"] }) {
  const { slug } = await params;
  const [p, zones, freeFrom, all] = await Promise.all([getProduct(slug), getZones(), getFreeDeliveryFrom(), getAllProductCards()]);
  if (!p) notFound();

  const url = `${siteConfig.url}/product/${p.slug}`;
  const pairings = p.pairings.length ? p.pairings : all.filter((x) => x.id !== p.id && x.step !== p.step).slice(0, 4);
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    image: p.images.map((i) => `${siteConfig.url}${i.url}`),
    sku: p.variants[0]?.sku,
    brand: { "@type": "Brand", name: siteConfig.name },
    category: p.categoryName ?? undefined,
    offers: p.variants.map((v) => ({
      "@type": "Offer",
      name: v.name,
      sku: v.sku,
      price: (v.priceKobo / 100).toFixed(2),
      priceCurrency: "NGN",
      availability: v.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url,
      seller: { "@type": "Organization", name: siteConfig.name },
    })),
    ...(p.rating.count
      ? {
          aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating.avg, reviewCount: p.rating.count },
          review: p.reviews.slice(0, 5).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.authorName },
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
            reviewBody: r.body,
            datePublished: new Date(r.createdAt).toISOString().slice(0, 10),
          })),
        }
      : {}),
  };

  return (
    <>
      <JsonLd data={productLd} />
      <div className="container-page">
        <PageHeader
          crumbs={[
            { name: "Home", path: "/" },
            { name: "Shop", path: "/shop" },
            ...(p.categorySlug ? [{ name: p.categoryName!, path: `/category/${p.categorySlug}` }] : []),
            { name: p.name, path: `/product/${p.slug}` },
          ]}
        />
        <div className="grid gap-10 md:grid-cols-2 md:gap-14 lg:gap-20">
          <div className="min-w-0 md:sticky md:top-28 md:self-start">
            <ProductGallery images={p.images} name={p.name} />
          </div>
          <div className="flex min-w-0 flex-col gap-7">
            <div>
              <p className="eyebrow">{STEP_LABEL[p.step as Step] ?? p.categoryName}</p>
              <div className="mt-3 flex items-start justify-between gap-4">
                <h1 className="display-md" data-wa-product={p.name}>
                  {p.name}
                </h1>
                <Suspense fallback={<span className="size-11 shrink-0" />}>
                  <FavouriteSlot productId={p.id} />
                </Suspense>
              </div>
              <p className="lede mt-4">{p.tagline}</p>
              {p.rating.count ? (
                <a href="#reviews" className="mt-4 inline-flex">
                  <Stars value={p.rating.avg} count={p.rating.count} size="md" />
                </a>
              ) : null}
              {p.sold30d >= 5 ? <p className="mt-3 text-[13px] text-taupe">{p.sold30d}+ sold in the last 30 days</p> : null}
            </div>

            <BuyBox productName={p.name} variants={p.variants} freeFromKobo={freeFrom} />

            <div className="flex flex-wrap gap-2">
              {p.concerns.map((c) => (
                <a key={c.slug} href={`/concerns/${c.slug}`} className="chip h-9 text-[13px]">
                  {c.name}
                </a>
              ))}
              {p.skinTypes.length && p.skinTypes.length < 5 ? (
                <span className="chip h-9 text-[13px]">
                  For {p.skinTypes.filter(isSkinType).map((s) => SKIN_TYPE_LABEL[s].toLowerCase()).join(", ")} skin
                </span>
              ) : null}
            </div>

            <div className="border-t border-line">
              <Detail title="Why you'll love it" open>
                <p>{p.description}</p>
              </Detail>
              {p.keyIngredients ? (
                <Detail title="Key ingredients">
                  <ul className="space-y-1.5">
                    {p.keyIngredients.split(",").map((i) => (
                      <li key={i} className="flex gap-3">
                        <span className="mt-2.5 size-1 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                        {i.trim()}
                      </li>
                    ))}
                  </ul>
                </Detail>
              ) : null}
              {p.howToUse ? (
                <Detail title="How to use">
                  <p>{p.howToUse}</p>
                </Detail>
              ) : null}
              {p.ingredients ? (
                <Detail title="Full ingredients">
                  <p className="text-[13px] text-taupe">{p.ingredients}</p>
                  <p className="mt-3 text-[13px] text-taupe">Patch test before first use. Free from hydroquinone, mercury and steroids.</p>
                </Detail>
              ) : null}
              <Detail title="Delivery & returns">
                <ul className="space-y-2">
                  {zones.map((z) => (
                    <li key={z.id} className="flex justify-between gap-4">
                      <span>
                        {z.name} <span className="text-taupe">· {z.etaText}</span>
                      </span>
                      <span className="shrink-0">{formatNaira(z.feeKobo)}</span>
                    </li>
                  ))}
                </ul>
                {freeFrom ? <p className="mt-3 text-[13px] text-taupe">Complimentary over {formatNaira(freeFrom)} in Lagos. Unopened items can be returned within 14 days.</p> : null}
              </Detail>
            </div>
          </div>
        </div>

        <section id="reviews" className="scroll-mt-28 pt-24 md:pt-32" {...aos()}>
          <SectionHead
            eyebrow="Verified buyers"
            title={
              p.rating.count ? (
                <span className="flex flex-wrap items-baseline gap-x-5">
                  {p.rating.avg.toFixed(1)} <Stars value={p.rating.avg} count={p.rating.count} size="md" />
                </span>
              ) : (
                <>
                  Reviews, <em>soon</em>
                </>
              )
            }
          />
          {p.reviews.length ? (
            <ul className="mb-10 grid gap-5 md:grid-cols-2">
              {p.reviews.map((r) => (
                <li key={r.id} className="rounded-[24px] bg-cream p-6">
                  <Stars value={r.rating} />
                  {r.title ? <p className="mt-3 font-serif text-[22px] leading-tight">{r.title}</p> : null}
                  <p className="mt-2 text-[15px]">{r.body}</p>
                  <p className="mt-4 text-[12px] text-taupe">
                    {r.authorName} · {isSkinType(r.skinType) ? SKIN_TYPE_LABEL[r.skinType] : r.skinType} skin · {formatDate(r.createdAt)} · Verified buyer
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-8 max-w-xl text-taupe">Be the first to share how {p.name} works on your skin. Reviews are written by verified buyers only.</p>
          )}
          <Suspense fallback={null}>
            <ReviewSlot productId={p.id} slug={p.slug} />
          </Suspense>
        </section>

        {pairings.length ? (
          <section className="pt-24 md:pt-32">
            <SectionHead
              eyebrow="Complete the ritual"
              title={
                <>
                  Pairs <em>beautifully</em> with
                </>
              }
            />
            <ProductGrid products={pairings.slice(0, 4)} />
          </section>
        ) : null}
      </div>
    </>
  );
}

export default function ProductPage({ params }: PageProps<"/product/[slug]">) {
  return (
    <Suspense
      fallback={
        <div className="container-page grid gap-10 pt-28 md:grid-cols-2">
          <div className="aspect-[4/5] animate-pulse rounded-[28px] bg-mist" />
          <div className="h-96 animate-pulse rounded-[28px] bg-mist/60" />
        </div>
      }
    >
      <Product params={params} />
    </Suspense>
  );
}
