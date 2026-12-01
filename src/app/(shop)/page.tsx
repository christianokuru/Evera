import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { Monogram } from "@/components/brand/logo";
import { Price, SectionHead } from "@/components/store/bits";
import { buttonVariants } from "@/components/ui/button";
import { articles } from "@/content/articles";
import { BundleCard } from "@/features/catalogue/components/bundle-card";
import { ProductCard, ProductGrid } from "@/features/catalogue/components/product-card";
import { QuickAdd } from "@/features/catalogue/components/quick-add";
import { getAllProductCards, getBundles, getConcerns } from "@/features/catalogue/repository";
import { listProducts } from "@/features/catalogue/service";
import { JsonLd, organizationLd, websiteLd } from "@/lib/json-ld";
import { formatDate } from "@/lib/format";
import { aos } from "@/lib/aos";

const STEPS = [
  { n: "01", step: "cleanse", title: "Cleanse", line: "Clean, never stripped." },
  { n: "02", step: "treat", title: "Treat", line: "Clinical actives, gentle hands." },
  { n: "03", step: "moisturise", title: "Moisturise", line: "Comfort that lasts." },
  { n: "04", step: "protect", title: "Protect", line: "SPF with no white cast." },
] as const;

const PROMISES = [
  ["Made for melanin-rich skin", "Every formula is chosen for deeper skin tones first."],
  ["No hydroquinone. No mercury.", "Brightening that respects your skin, never bleaches it."],
  ["Delivered across Nigeria", "Lagos in 1–2 working days, everywhere else within a week."],
  ["Secure checkout", "Card, transfer or USSD, protected by Paystack."],
] as const;

/** The featured product inside the hero photo, from the live catalogue. */
async function HeroProduct() {
  await connection();
  const all = await getAllProductCards();
  const p = all.find((c) => c.featured && c.totalStock > 0 && c.step !== "body") ?? all.find((c) => c.totalStock > 0);
  if (!p) return null;
  return (
    <div className="flex items-end gap-4 md:gap-6">
      <Link
        href={`/product/${p.slug}`}
        className="relative block size-[84px] shrink-0 overflow-hidden rounded-[18px] bg-ivory shadow-[0_20px_40px_-24px_rgba(43,33,30,0.6)] transition-transform duration-700 hover:-translate-y-1 md:size-[170px] md:rounded-[22px]"
        aria-label={p.name}
      >
        {p.image ? <Image src={p.image.url} alt={p.image.alt} fill sizes="(min-width: 768px) 170px, 84px" className="object-cover" /> : null}
      </Link>
      <div className="min-w-0 flex-1 md:max-w-[280px]">
        <Link href={`/product/${p.slug}`} className="block font-serif text-[22px] leading-tight text-ivory md:text-[30px]">
          {p.name}
        </Link>
        {p.tagline ? <p className="mt-2 hidden text-[11px] leading-relaxed tracking-[0.14em] text-ivory/85 uppercase md:block">{p.tagline}</p> : null}
        <div className="mt-2 flex items-center gap-4 md:mt-5">
          <Price kobo={p.fromKobo} compareAtKobo={p.compareAtKobo} from={p.variantCount > 1} className="text-[15px] text-ivory md:text-[20px] [&_s]:text-ivory/60 [&_.text-taupe]:text-ivory/75" />
          <QuickAdd variantId={p.defaultVariantId} slug={p.slug} name={p.name} priceKobo={p.fromKobo} single={p.variantCount === 1} soldOut={p.totalStock <= 0} glass />
        </div>
      </div>
    </div>
  );
}

async function ConcernPills() {
  await connection();
  const concerns = await getConcerns();
  return (
    <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:justify-center lg:px-0">
      {concerns.map((c) => (
        <Link key={c.slug} href={`/concerns/${c.slug}`} className="chip h-12 shrink-0 gap-3 pr-5 pl-1.5">
          {c.imageUrl ? (
            <span className="relative size-9 overflow-hidden rounded-full bg-mist">
              <Image src={c.imageUrl} alt="" fill sizes="36px" className="object-cover" />
            </span>
          ) : null}
          {c.name}
        </Link>
      ))}
    </div>
  );
}

async function Bestsellers() {
  await connection();
  const products = (await listProducts({ sort: "bestsellers" })).filter((p) => p.step !== "body").slice(0, 4);
  return <ProductGrid products={products} />;
}

async function Rituals() {
  await connection();
  const bundles = await getBundles();
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {bundles.slice(0, 3).map((b, i) => (
        <div key={b.id} {...aos(i)}>
          <BundleCard b={b} />
        </div>
      ))}
    </div>
  );
}

async function BodyEdit() {
  await connection();
  const products = (await getAllProductCards()).filter((p) => p.step === "body").slice(0, 2);
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5">
      {products.map((p, i) => (
        <ProductCard key={p.id} p={p} sizes="(min-width: 1024px) 22vw, 50vw" reveal={i} />
      ))}
    </div>
  );
}

const GridSkeleton = ({ n = 4 }: { n?: number }) => (
  <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-7">
    {Array.from({ length: n }, (_, i) => (
      <div key={i} className="aspect-[4/5] animate-pulse rounded-[24px] bg-mist" />
    ))}
  </div>
);

export default function HomePage() {
  return (
    <>
      <JsonLd data={[organizationLd, websiteLd]} />

      {/* Hero: one line of type, then a wide photo with the featured product inside it. */}
      <section className="container-page pt-8 pb-16 md:pt-12 lg:pb-24">
        <h1 className="reveal text-[clamp(3rem,11vw,5.5rem)] leading-[0.95] tracking-[-0.02em] lg:text-[clamp(5rem,7.3vw,8.75rem)] lg:whitespace-nowrap">
          <em className="font-serif font-light">Your skin&rsquo;s</em> <span className="font-sans font-light tracking-[-0.04em] whitespace-nowrap">quiet luxury</span>
        </h1>
        <div className="reveal reveal-delay-2 relative mt-6 aspect-[4/5] overflow-hidden rounded-[28px] bg-[#e7a33e] sm:aspect-[4/3] md:mt-10 lg:aspect-[2/1]">
          <Image
            src="/images/hero-gold-wide.webp"
            alt="Woman with deep brown skin laughing against a warm gold backdrop"
            fill
            loading="eager"
            fetchPriority="high"
            sizes="(min-width: 1440px) 1360px, 100vw"
            className="object-cover object-[52%_30%]"
          />
          {/* Soft shade so the light text stays readable on the photo */}
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(43,33,30,0.28)_0%,transparent_22%,transparent_50%,rgba(43,33,30,0.55)_100%)]" />

          <ul className="absolute inset-x-0 top-0 flex justify-between gap-6 p-5 text-[10px] tracking-[0.2em] text-ivory uppercase md:p-9 md:text-[11px]">
            <li>Made for melanin-rich skin</li>
            <li className="hidden lg:block">No hydroquinone. No mercury.</li>
            <li className="hidden md:block">Delivered across Nigeria</li>
          </ul>

          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-8 p-5 md:p-9">
            <Suspense fallback={null}>
              <HeroProduct />
            </Suspense>
            <div className="hidden max-w-[300px] flex-col items-start gap-5 lg:flex">
              <p className="text-[11px] leading-relaxed tracking-[0.14em] text-ivory uppercase">Clinical percentages, gentle textures and never a bleaching agent. Sealed, and sent straight from us to your door.</p>
              <Link href="/shop" className="inline-flex h-12 items-center rounded-full border border-ivory/60 bg-ivory/15 px-8 text-[11px] tracking-[0.2em] text-ivory uppercase backdrop-blur-md transition-colors duration-500 hover:bg-ivory hover:text-espresso">
                Explore
              </Link>
            </div>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3 lg:hidden">
          <Link href="/shop" className={buttonVariants({ size: "lg" })}>
            Shop the collection
          </Link>
          <Link href="/quiz" className={buttonVariants({ size: "lg", variant: "outline" })}>
            Find your ritual
          </Link>
        </div>
      </section>

      {/* Shop by concern pills */}
      <section aria-labelledby="concerns-title" className="container-page pb-20 md:pb-28" {...aos()}>
        <p id="concerns-title" className="eyebrow mb-5 text-center">
          Shop by concern
        </p>
        <Suspense fallback={<div className="h-12" />}>
          <ConcernPills />
        </Suspense>
      </section>

      {/* Bestsellers */}
      <section className="container-page pb-24 md:pb-32">
        <SectionHead
          eyebrow="Most loved"
          title={
            <>
              The <em>essentials</em>
            </>
          }
          link={
            <Link href="/shop?sort=bestsellers" className={buttonVariants({ variant: "link" })}>
              Shop all
            </Link>
          }
        />
        <Suspense fallback={<GridSkeleton />}>
          <Bestsellers />
        </Suspense>
      </section>

      {/* Manifesto: typography as the image */}
      <section className="border-y border-line bg-cream">
        <div className="container-page py-20 md:py-32">
          <div {...aos(0, "fade")}>
            <Monogram className="mx-auto block w-11 text-espresso" />
          </div>
          <p {...aos(1)} className="mx-auto mt-10 max-w-5xl text-center font-serif text-[clamp(1.9rem,5vw,4rem)] leading-[1.12] font-light">
            Made for skin that holds the sun. <em className="text-taupe">Clinical percentages</em>, gentle textures and{" "}
            <span className="underline decoration-gold decoration-1 underline-offset-[10px]">never a bleaching agent</span>. Every order sealed and sent
            straight from us to you, so what you open is always the real thing.
          </p>
        </div>
      </section>

      {/* The ritual, numbered */}
      <section className="container-page py-24 md:py-32">
        <SectionHead eyebrow="The ritual" title="Four steps. Nothing more." />
        <ol className="border-t border-line">
          {STEPS.map((s, i) => (
            <li key={s.step} {...aos(i)}>
              <Link href={`/shop?step=${s.step}`} className="group grid grid-cols-[auto_1fr_auto] items-baseline gap-5 border-b border-line py-6 md:gap-10 md:py-8">
                <span className="eyebrow">{s.n}</span>
                <span className="flex flex-col gap-1 md:flex-row md:items-baseline md:gap-8">
                  <span className="font-serif text-[clamp(2.4rem,7vw,5rem)] leading-none font-light transition-[letter-spacing] duration-500 group-hover:tracking-[0.02em]">
                    {s.title}
                  </span>
                  <span className="text-[15px] text-taupe">{s.line}</span>
                </span>
                <ArrowUpRight className="size-5 text-taupe transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1" strokeWidth={1.2} />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* Rituals (bundles) */}
      <section className="container-page pb-24 md:pb-32">
        <SectionHead
          eyebrow="Ritual sets"
          title={
            <>
              Complete routines, <em>gently priced</em>
            </>
          }
          link={
            <Link href="/rituals" className={buttonVariants({ variant: "link" })}>
              All rituals
            </Link>
          }
        />
        <Suspense fallback={<GridSkeleton n={3} />}>
          <Rituals />
        </Suspense>
      </section>

      {/* Quiz band */}
      <section className="container-page pb-24 md:pb-32">
        <div className="grid overflow-hidden rounded-[28px] bg-blush md:grid-cols-2" {...aos()}>
          <div className="flex flex-col justify-center p-8 md:p-14">
            <p className="eyebrow">Two minutes · Four questions</p>
            <h2 className="display-lg mt-5">
              Not sure
              <br />
              <em>where to begin?</em>
            </h2>
            <p className="lede mt-5 max-w-md text-espresso/80">Tell us how your skin feels and what you&rsquo;d love to change. We&rsquo;ll build a ritual around you.</p>
            <Link href="/quiz" className={`${buttonVariants({ size: "lg" })} mt-8 self-start`}>
              Take the skin quiz
            </Link>
          </div>
          <div className="relative min-h-[320px] md:min-h-[520px]">
            <Image src="/images/ritual-cream-cheek.webp" alt="Woman applying a dot of cream to her cheek" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
        </div>
      </section>

      {/* Body edit */}
      <section className="container-page grid gap-12 pb-24 md:grid-cols-2 md:items-center md:pb-32">
        <div {...aos()}>
          <p className="eyebrow">The body edit</p>
          <h2 className="display-lg mt-5">
            Glow from
            <br />
            <em>shoulder to ankle.</em>
          </h2>
          <p className="lede mt-5 max-w-md">Whipped shea and a dry oil with a whisper of gold, for skin that catches the light.</p>
          <Link href="/shop?category=body" className={`${buttonVariants({ variant: "link" })} mt-8`}>
            Shop body
          </Link>
        </div>
        <Suspense fallback={<GridSkeleton n={2} />}>
          <BodyEdit />
        </Suspense>
      </section>

      {/* Promises */}
      <section className="border-y border-line">
        <div className="container-page grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {PROMISES.map(([t, d], i) => (
            <div key={t} {...aos(i)} className="py-8 sm:px-6 lg:py-12 first:sm:pl-0">
              <p className="font-serif text-[22px] leading-tight">{t}</p>
              <p className="mt-2 text-[14px] text-taupe">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Journal */}
      <section className="container-page pt-24 md:pt-32">
        <SectionHead
          eyebrow="The journal"
          title={
            <>
              Notes on <em>skin & light</em>
            </>
          }
          link={
            <Link href="/journal" className={buttonVariants({ variant: "link" })}>
              Read all
            </Link>
          }
        />
        <div className="grid gap-10 md:grid-cols-3">
          {articles.slice(0, 3).map((a, i) => (
            <Link key={a.slug} href={`/journal/${a.slug}`} className="group" {...aos(i)}>
              <div className="card-photo relative aspect-[4/3]">
                <Image src={a.image} alt={a.imageAlt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-[1.2s] group-hover:scale-[1.03]" />
              </div>
              <p className="eyebrow mt-5">
                {formatDate(a.published)} · {a.readMinutes} min read
              </p>
              <h3 className="mt-2 font-serif text-[26px] leading-tight">{a.title}</h3>
              <p className="mt-2 text-[14px] text-taupe">{a.excerpt}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
