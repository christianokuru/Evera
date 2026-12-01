import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHeader } from "@/components/store/page-header";
import { articles } from "@/content/articles";
import { formatDate } from "@/lib/format";
import { aos } from "@/lib/aos";

export const metadata: Metadata = {
  title: "The Journal: skincare advice for melanin-rich skin",
  description: "Honest, practical guides to dark spots, sunscreen, routines and ingredients for melanin-rich skin in Nigeria.",
  alternates: { canonical: "/journal" },
};

export default function JournalPage() {
  const [lead, ...rest] = articles;
  return (
    <div className="container-page">
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Journal", path: "/journal" },
        ]}
        eyebrow="The journal"
        title={
          <>
            Notes on <em>skin &amp; light.</em>
          </>
        }
        lede="Practical, honest guides for melanin-rich skin, written for the Nigerian sun."
      />
      <Link href={`/journal/${lead.slug}`} className="group grid gap-8 md:grid-cols-2 md:items-center">
        <div className="card-photo relative aspect-[4/3]">
          <Image src={lead.image} alt={lead.imageAlt} fill loading="eager" fetchPriority="high" sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-[1.2s] group-hover:scale-[1.03]" />
        </div>
        <div>
          <p className="eyebrow">
            {formatDate(lead.published)} · {lead.readMinutes} min read
          </p>
          <h2 className="display-md mt-4">{lead.title}</h2>
          <p className="lede mt-4">{lead.excerpt}</p>
        </div>
      </Link>
      <div className="mt-20 grid gap-12 md:grid-cols-3">
        {rest.map((a, i) => (
          <Link key={a.slug} href={`/journal/${a.slug}`} className="group" {...aos(i % 3)}>
            <div className="card-photo relative aspect-[4/3]">
              <Image src={a.image} alt={a.imageAlt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-[1.2s] group-hover:scale-[1.03]" />
            </div>
            <p className="eyebrow mt-5">
              {formatDate(a.published)} · {a.readMinutes} min read
            </p>
            <h2 className="mt-2 font-serif text-[26px] leading-tight">{a.title}</h2>
            <p className="mt-2 text-[14px] text-taupe">{a.excerpt}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
