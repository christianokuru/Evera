import Link from "next/link";
import { cn } from "cn";

/** Small shared admin building blocks (server-safe). */

export function AdminHeader({ title, sub, actions }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-serif text-[clamp(2rem,5vw,2.75rem)] leading-none font-light">{title}</h1>
        {sub ? <p className="mt-2 text-[14px] text-taupe">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Card({ title, children, className, action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={cn("min-w-0 rounded-[24px] bg-cream p-5 md:p-6", className)}>
      {title ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-serif text-[22px] leading-tight">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-[18px] border border-dashed border-line p-8 text-center text-[14px] text-taupe">{children}</p>;
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-2 text-[14px]">
      {page > 1 ? (
        <Link href={href(page - 1)} className="chip h-9">
          Previous
        </Link>
      ) : null}
      <span className="px-3 text-taupe">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="chip h-9">
          Next
        </Link>
      ) : null}
    </nav>
  );
}

/** A short plain-English hint under a field (shown on phones too, unlike a tooltip). */
export function Hint({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("text-[12px] leading-snug text-taupe", className)}>{children}</span>;
}

/** A short "what each box means" list for row-style forms whose boxes have no visible labels. */
export function FieldGuide({ items }: { items: [term: string, text: string][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-1.5 rounded-[18px] border border-line p-4 text-[12px] leading-snug sm:grid-cols-2">
      {items.map(([term, text]) => (
        <div key={term}>
          <dt className="inline font-medium text-espresso">{term}: </dt>
          <dd className="inline text-taupe">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
