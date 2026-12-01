import Image from "next/image";
import Link from "next/link";
import { Badge, Price, Stars } from "@/components/store/bits";
import { STEP_LABEL, type Step } from "@/lib/skin";
import type { ProductCard as Card } from "../repository";
import { LOW_STOCK } from "../service";
import { QuickAdd } from "./quick-add";
import { aos } from "@/lib/aos";

/** Photo-first card (Shop-style rounded image, soft lift), typography underneath. */
export function ProductCard({ p, priority, sizes = "(min-width: 1024px) 25vw, 50vw", reveal }: { p: Card; priority?: boolean; sizes?: string; reveal?: number }) {
  const soldOut = p.totalStock <= 0;
  const low = !soldOut && p.totalStock <= LOW_STOCK;
  const badge = soldOut ? "Sold out" : low ? `Only ${p.totalStock} left` : p.sold30d >= 10 ? "Bestseller" : p.isNew ? "New" : null;
  return (
    <article className="group relative flex min-w-0 flex-col" {...(reveal === undefined ? {} : aos(reveal))}>
      <div className="card-photo relative aspect-[4/5]">
        <Link href={`/product/${p.slug}`} className="absolute inset-0" aria-label={p.name}>
          {p.image ? (
            <Image src={p.image.url} alt={p.image.alt} fill sizes={sizes} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} className="object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.03]" />
          ) : null}
          {p.hoverImage ? (
            <Image src={p.hoverImage.url} alt="" fill sizes={sizes} className="hidden object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100 md:block" />
          ) : null}
        </Link>
        {badge ? (
          <Badge tone={soldOut ? "dark" : "light"} className="absolute top-3 left-3">
            {badge}
          </Badge>
        ) : null}
        <div className="absolute right-3 bottom-3">
          <QuickAdd variantId={p.defaultVariantId} slug={p.slug} name={p.name} priceKobo={p.fromKobo} single={p.variantCount === 1} soldOut={soldOut} />
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-1 px-1">
        <p className="eyebrow text-[10px]">{STEP_LABEL[p.step as Step] ?? p.categoryName}</p>
        <h3 className="font-serif text-[21px] leading-tight md:text-[23px]">
          <Link href={`/product/${p.slug}`} className="link-underline">
            {p.name}
          </Link>
        </h3>
        {p.tagline ? <p className="line-clamp-2 text-[13.5px] leading-snug text-taupe">{p.tagline}</p> : null}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[14px]">
          <Price kobo={p.fromKobo} compareAtKobo={p.compareAtKobo} from={p.variantCount > 1} />
          {p.rating.count ? <Stars value={p.rating.avg} count={p.rating.count} /> : null}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, priorityCount = 0 }: { products: Card[]; priorityCount?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-14">
      {products.map((p, i) => (
        <ProductCard key={p.id} p={p} priority={i < priorityCount} reveal={i % 4} />
      ))}
    </div>
  );
}
