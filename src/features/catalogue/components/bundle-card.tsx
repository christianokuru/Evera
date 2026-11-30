import Image from "next/image";
import Link from "next/link";
import { Badge, Price } from "@/components/store/bits";
import { formatNaira } from "@/lib/money";
import type { BundleCard as Bundle } from "../repository";

export function BundleCard({ b }: { b: Bundle }) {
  const save = b.valueKobo - b.priceKobo;
  return (
    <Link href={`/rituals/${b.slug}`} className="group flex flex-col">
      <div className="card-photo relative aspect-[5/4]">
        {b.imageUrl ? (
          <Image src={b.imageUrl} alt={b.name} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-[1.2s] group-hover:scale-[1.03]" />
        ) : null}
        {save > 0 ? (
          <Badge tone="light" className="absolute top-3 left-3">
            Save {formatNaira(save)}
          </Badge>
        ) : null}
        {!b.available ? (
          <Badge tone="dark" className="absolute top-3 right-3">
            Sold out
          </Badge>
        ) : null}
      </div>
      <div className="mt-4 px-1">
        <p className="eyebrow text-[10px]">{b.items.length} steps</p>
        <h3 className="mt-1 font-serif text-[24px] leading-tight">{b.name}</h3>
        <p className="mt-1 text-[13.5px] text-taupe">{b.tagline}</p>
        <Price kobo={b.priceKobo} compareAtKobo={b.valueKobo} className="mt-2 text-[14px]" />
      </div>
    </Link>
  );
}
