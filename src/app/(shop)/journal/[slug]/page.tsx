import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SectionHead } from "@/components/store/bits";
import { ArticleBody } from "@/components/store/article-body";
import { PageHeader } from "@/components/store/page-header";
import { articles, getArticle } from "@/content/articles";
import { ProductGrid } from "@/features/catalogue/components/product-card";
import { getAllProductCards } from "@/features/catalogue/repository";
import { formatDate } from "@/lib/format";
import { JsonLd } from "@/lib/json-ld";
import { siteConfig } from "@/lib/site";
import { aos } from "@/lib/aos";

export function generateStaticParams() {
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/journal/[slug]">): Promise<Metadata> {
  const a = getArticle((await params).slug);
  if (!a) notFound();
  return {
    title: a.title,
    description: a.description,
    keywords: a.keywords,
    alternates: { canonical: `/journal/${a.slug}` },
    openGraph: { type: "article", title: a.title, description: a.description, publishedTime: a.published, images: [{ url: a.image, alt: a.imageAlt }] },
  };
}

async function Related({ slugs }: { slugs: string[] }) {
  await connection();
  const all = await getAllProductCards();
  const products = slugs.map((s) => all.find((p) => p.slug === s)).filter((p) => !!p);
  if (!products.length) return null;
  return (
    <section className="pt-24" {...aos()}>
      <SectionHead eyebrow="Mentioned in this guide" title={<>Shop the <em>edit</em></>} />
      <ProductGrid products={products} />
    </section>
  );
}

async function Article({ params }: { params: PageProps<"/journal/[slug]">["params"] }) {
  const a = getArticle((await params).slug);
  if (!a) notFound();
  const url = `${siteConfig.url}/journal/${a.slug}`;
  return (
    <article className="container-page">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: a.title,
            description: a.description,
            image: `${siteConfig.url}${a.image}`,
            datePublished: a.published,
            dateModified: a.published,
            author: { "@type": "Organization", name: siteConfig.name },
            publisher: { "@type": "Organization", name: siteConfig.name, logo: { "@type": "ImageObject", url: `${siteConfig.url}/icon.png` } },
            mainEntityOfPage: url,
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: a.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          },
        ]}
      />
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Journal", path: "/journal" },
          { name: a.title, path: `/journal/${a.slug}` },
        ]}
        eyebrow={`${formatDate(a.published)} · ${a.readMinutes} min read`}
        title={a.title}
        lede={a.excerpt}
      />
      <div className="card-photo relative aspect-[16/9] md:aspect-[21/9]">
        <Image src={a.image} alt={a.imageAlt} fill loading="eager" fetchPriority="high" sizes="100vw" className="object-cover" />
      </div>
      <div className="mx-auto mt-14 max-w-[68ch]">
        <ArticleBody blocks={a.body} />
        <section className="mt-16 border-t border-line pt-10" {...aos()}>
          <h2 className="display-sm mb-6">Questions, answered</h2>
          {a.faq.map((f) => (
            <details key={f.q} className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-serif text-[20px] [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="text-[18px] font-light transition-transform group-open:rotate-45" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="pb-5 text-[15px] text-taupe">{f.a}</p>
            </details>
          ))}
        </section>
      </div>
      <Suspense fallback={null}>
        <Related slugs={a.related} />
      </Suspense>
    </article>
  );
}

export default function ArticlePage({ params }: PageProps<"/journal/[slug]">) {
  return (
    <Suspense fallback={<div className="container-page pt-28"><div className="h-96 animate-pulse rounded-[28px] bg-mist" /></div>}>
      <Article params={params} />
    </Suspense>
  );
}
