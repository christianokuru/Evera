import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/store/page-header";
import { getConcerns } from "@/features/catalogue/repository";
import { aos } from "@/lib/aos";

export const metadata: Metadata = {
  title: "Shop by skin concern",
  description: "Dark spots, breakouts, dullness, dryness, fine lines or texture: find Evéra skincare chosen for your concern and made for melanin-rich skin.",
  alternates: { canonical: "/concerns" },
};

async function Concerns() {
  await connection();
  const concerns = await getConcerns();
  return (
    <ul className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {concerns.map((c, i) => (
        <li key={c.slug} {...aos(i % 3)}>
          <Link href={`/concerns/${c.slug}`} className="group block">
            <div className="card-photo relative aspect-[4/5]">
              {c.imageUrl ? <Image src={c.imageUrl} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" loading={i < 2 ? "eager" : "lazy"} fetchPriority={i < 2 ? "high" : "auto"} className="object-cover transition-transform duration-[1.2s] group-hover:scale-[1.03]" /> : null}
            </div>
            <div className="mt-5 flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">0{i + 1}</p>
                <h2 className="mt-2 font-serif text-[30px] leading-tight">{c.name}</h2>
                <p className="mt-2 text-[14px] text-taupe">{c.blurb}</p>
              </div>
              <ArrowUpRight className="mt-8 size-5 shrink-0 text-taupe transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" strokeWidth={1.2} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function ConcernsPage() {
  return (
    <div className="container-page">
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Concerns", path: "/concerns" },
        ]}
        eyebrow="Shop by concern"
        title={
          <>
            Start with <em>what you&rsquo;d love to change.</em>
          </>
        }
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[24px] bg-mist" />}>
        <Concerns />
      </Suspense>
    </div>
  );
}
