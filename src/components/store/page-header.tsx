import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { breadcrumbs, JsonLd } from "@/lib/json-ld";

/** Breadcrumbs (with JSON-LD) + big serif title. The type is the banner. */
export function PageHeader({
  crumbs,
  eyebrow,
  title,
  lede,
}: {
  crumbs: { name: string; path: string }[];
  eyebrow?: string;
  title?: React.ReactNode;
  lede?: React.ReactNode;
}) {
  return (
    <header className={title ? "pt-8 pb-10 md:pt-12 md:pb-14" : "pt-6 pb-6 md:pt-10 md:pb-8"}>
      <JsonLd data={breadcrumbs(crumbs)} />
      <nav aria-label="Breadcrumb" className={`${title ? "mb-8" : ""} flex flex-wrap items-center gap-1 text-[12px] text-taupe`}>
        {crumbs.map((c, i) => (
          <span key={c.path} className="inline-flex items-center gap-1">
            {i > 0 ? <ChevronRight className="size-3" aria-hidden="true" /> : null}
            {i < crumbs.length - 1 ? (
              <Link href={c.path} className="hover:text-espresso">
                {c.name}
              </Link>
            ) : (
              <span aria-current="page" className="text-espresso">
                {c.name}
              </span>
            )}
          </span>
        ))}
      </nav>
      {eyebrow ? <p className="eyebrow mb-4">{eyebrow}</p> : null}
      {title ? <h1 className="display-lg">{title}</h1> : null}
      {lede ? <p className="lede mt-5 max-w-2xl">{lede}</p> : null}
    </header>
  );
}
