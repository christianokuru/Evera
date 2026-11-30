import { ArrowRight, Search } from "lucide-react";
import { cn } from "cn";

/** Pill search (GET /shop?q=). Works without JavaScript. */
export function SearchForm({ className, autoFocus, defaultValue }: { className?: string; autoFocus?: boolean; defaultValue?: string }) {
  return (
    <form action="/shop" method="get" role="search" className={cn("relative", className)}>
      <label htmlFor="site-search" className="sr-only">
        Search Evéra
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-5 size-4 -translate-y-1/2 text-taupe" aria-hidden="true" />
      <input
        id="site-search"
        name="q"
        type="search"
        maxLength={60}
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        placeholder="What is your skin asking for?"
        className="h-12 w-full rounded-full border border-line bg-cream pr-14 pl-12 text-[15px] shadow-[var(--shadow-soft)] placeholder:text-taupe/80 focus:border-espresso focus:outline-none"
      />
      <button type="submit" aria-label="Search" className="absolute top-1 right-1 grid size-10 place-items-center rounded-full bg-espresso text-ivory transition-colors hover:bg-[#3d342f]">
        <ArrowRight className="size-4" />
      </button>
    </form>
  );
}
