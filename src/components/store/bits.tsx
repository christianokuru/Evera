import { Star } from "lucide-react";
import { cn } from "cn";
import { formatNaira, percentOff } from "@/lib/money";
import { aos } from "@/lib/aos";

export function Price({ kobo, compareAtKobo, from, className }: { kobo: number; compareAtKobo?: number | null; from?: boolean; className?: string }) {
  const off = percentOff(kobo, compareAtKobo);
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2", className)}>
      <span>
        {from ? <span className="text-taupe">From </span> : null}
        {formatNaira(kobo)}
      </span>
      {off ? (
        <>
          <s className="text-taupe/80">{formatNaira(compareAtKobo!)}</s>
          <span className="text-[12px] tracking-wide text-sale">−{off}%</span>
        </>
      ) : null}
    </span>
  );
}

export function Stars({ value, count, className, size = "sm" }: { value: number; count?: number; className?: string; size?: "sm" | "md" }) {
  const s = size === "md" ? "size-4" : "size-3";
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)} aria-label={`Rated ${value} out of 5${count !== undefined ? ` from ${count} reviews` : ""}`}>
      <span className="flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={cn(s, i <= Math.round(value) ? "fill-gold text-gold" : "text-gold/40")} strokeWidth={1.2} />
        ))}
      </span>
      {count !== undefined ? <span className="text-[12px] text-taupe">({count})</span> : null}
    </span>
  );
}

export function Badge({ children, tone = "light", className }: { children: React.ReactNode; tone?: "light" | "dark" | "blush"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-[10px] tracking-[0.2em] uppercase",
        tone === "dark" ? "bg-espresso text-ivory" : tone === "blush" ? "bg-blush text-espresso" : "bg-ivory/90 text-espresso backdrop-blur",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Section heading: eyebrow, serif title, optional link. */
export function SectionHead({ eyebrow, title, link, className }: { eyebrow?: string; title: React.ReactNode; link?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-8 flex items-end justify-between gap-6 md:mb-12", className)} {...aos()}>
      <div>
        {eyebrow ? <p className="eyebrow mb-3">{eyebrow}</p> : null}
        <h2 className="display-md">{title}</h2>
      </div>
      {link ? <div className="shrink-0">{link}</div> : null}
    </div>
  );
}

export function EmptyState({ title, body, action, className }: { title: string; body?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center rounded-[28px] bg-cream px-6 py-16 text-center", className)}>
      <p className="font-serif text-[32px] leading-tight font-light">{title}</p>
      {body ? <p className="mt-3 max-w-sm text-[15px] text-taupe">{body}</p> : null}
      {action ? <div className="mt-7">{action}</div> : null}
    </div>
  );
}
