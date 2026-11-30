import { cn } from "cn";

/** The gold serum drop that replaces the accent on the É. */
function Drop({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 17" aria-hidden="true" className={cn("absolute left-1/2 -translate-x-1/2 rotate-[28deg]", className)}>
      <path d="M6 0C6 0 0 7.5 0 11a6 6 0 0 0 12 0C12 7.5 6 0 6 0Z" fill="var(--ev-gold)" />
    </svg>
  );
}

/** EVÉRA wordmark: Cormorant, wide tracking, drop accent. Sized by font-size. */
export function Wordmark({ className, drop = true }: { className?: string; drop?: boolean }) {
  return (
    <span role="img" aria-label="Evéra" className={cn("inline-flex items-baseline font-serif leading-none font-normal tracking-[0.36em]", className)}>
      <span aria-hidden="true">EV</span>
      <span aria-hidden="true" className="relative">
        E{drop ? <Drop className="top-[-0.32em] h-[0.24em] w-[0.17em] -ml-[0.18em]" /> : null}
      </span>
      <span aria-hidden="true" className="-mr-[0.36em]">
        RA
      </span>
    </span>
  );
}

/** Arch monogram: a thin arch framing a light E with the drop. */
export function Monogram({ className, stroke = "currentColor" }: { className?: string; stroke?: string }) {
  return (
    <span className={cn("relative inline-block aspect-[84/112] w-10", className)} aria-hidden="true">
      <svg viewBox="0 0 84 112" className="absolute inset-0 size-full">
        <path d="M1 111V42A41 41 0 0 1 83 42V111" fill="none" stroke={stroke} strokeWidth="1.2" />
      </svg>
      <span className="absolute bottom-[12%] left-1/2 -translate-x-1/2 font-serif text-[2.1em] leading-none font-light">
        <span className="relative">
          E<Drop className="top-[-0.3em] h-[0.24em] w-[0.17em]" />
        </span>
      </span>
    </span>
  );
}
