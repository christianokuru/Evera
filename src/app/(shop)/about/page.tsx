import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHeader } from "@/components/store/page-header";
import { buttonVariants } from "@/components/ui/button";
import { aos } from "@/lib/aos";

export const metadata: Metadata = {
  title: "Our story",
  description: "Evéra is a Lagos skincare house making gentle, effective formulas for melanin-rich skin. No bleaching agents, ever.",
  alternates: { canonical: "/about" },
};

const VALUES = [
  ["Deeper skin first", "Every formula is chosen and tested for how it behaves on melanin-rich skin, from texture to finish to the way it fades marks."],
  ["Clinical, never harsh", "Proven actives at effective percentages, cushioned with ceramides, squalane and oat so skin stays calm."],
  ["Nothing to hide", "No hydroquinone, no mercury, no steroids. Full ingredient lists on every product page."],
  ["Made to be finished", "Thoughtful sizes and a reorder reminder so your ritual never runs dry, and nothing goes to waste."],
] as const;

export default function AboutPage() {
  return (
    <div className="container-page">
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Our story", path: "/about" },
        ]}
        eyebrow="Our story"
        title={
          <>
            Quiet luxury, <em>for skin like ours.</em>
          </>
        }
      />
      <div className="grid gap-12 md:grid-cols-2 md:items-center">
        <div className="card-photo relative aspect-[4/5]">
          <Image src="/images/portrait-bronze.webp" alt="Woman with deep bronze skin in warm light" fill loading="eager" fetchPriority="high" sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
        </div>
        <div className="prose-evera">
          <p className="font-serif text-[28px] leading-snug">Evéra began with a simple frustration: luxury skincare rarely had skin like ours in mind.</p>
          <p>
            Serums that left a grey cast. Sunscreens that sat white on brown skin. &ldquo;Brightening&rdquo; that really meant bleaching. And marks that lingered for months after a single breakout.
          </p>
          <p>
            So we built a skincare house in Lagos around one idea: gentle, effective formulas made for melanin-rich skin first. Clinical percentages, cushioning textures, and a finish that looks like your skin, only more rested.
          </p>
          <p>The name comes from Eve, the first woman, and from &ldquo;era&rdquo;: a new chapter for how we care for our skin.</p>
        </div>
      </div>
      <section className="mt-24 grid gap-10 border-t border-line pt-14 sm:grid-cols-2" {...aos()}>
        {VALUES.map(([t, d], i) => (
          <div key={t}>
            <p className="eyebrow">0{i + 1}</p>
            <h2 className="mt-3 font-serif text-[30px] leading-tight">{t}</h2>
            <p className="mt-2 text-taupe">{d}</p>
          </div>
        ))}
      </section>
      <div className="mt-16 flex flex-wrap gap-3">
        <Link href="/shop" className={buttonVariants({ size: "lg" })}>
          Discover the collection
        </Link>
        <Link href="/quiz" className={buttonVariants({ size: "lg", variant: "outline" })}>
          Find your ritual
        </Link>
      </div>
    </div>
  );
}
