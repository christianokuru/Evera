"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { cn } from "cn";

/** Slow, calm open/close. Keep in sync with the duration classes below. */
const DURATION = 600;
const OPEN_EVENT = "ev:open-sheet";

/** Sheets that are mounted and listening, and open requests made before their sheet was ready. */
const ready = new Set<string>();
const requested = new Set<string>();

/** Open a sheet by name from anywhere (e.g. the mobile menu, Add to bag). */
export function openSheet(name: string) {
  if (ready.has(name)) window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: name }));
  else requested.add(name); // the page is still loading: open it the moment it's ready
}

type LenisLike = { stop(): void; start(): void };
const lenis = () => (window as unknown as { __lenis?: LenisLike }).__lenis;

/**
 * A side sheet on tablets and laptops, a bottom sheet covering 75% of the screen on phones.
 * The trigger is a real link (`href`) so it still works before JavaScript loads or in a new tab.
 */
export function Sheet({
  name,
  href,
  title,
  triggerLabel,
  triggerClassName,
  trigger,
  footer,
  children,
  testId,
}: {
  name: string;
  href: string;
  title: string;
  triggerLabel: string;
  triggerClassName?: string;
  trigger: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  testId?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [shown, setShown] = useState(false);
  const pathname = usePathname();

  const open = useCallback(() => {
    const d = ref.current;
    if (!d || d.open) return;
    if (timer.current) clearTimeout(timer.current);
    d.showModal();
    document.documentElement.style.overflow = "hidden";
    lenis()?.stop();
    // Two frames so the closed position paints first and the slide-in animates.
    requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
  }, []);

  const close = useCallback(() => {
    const d = ref.current;
    if (!d?.open) return;
    setShown(false);
    const wait = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : DURATION;
    timer.current = setTimeout(() => {
      d.close();
      document.documentElement.style.overflow = "";
      lenis()?.start();
    }, wait);
  }, []);

  // Close after navigating (a product link or Checkout inside the sheet).
  useEffect(() => {
    close();
  }, [pathname, close]);

  useEffect(() => {
    const onOpen = (e: Event) => (e as CustomEvent<string>).detail === name && open();
    window.addEventListener(OPEN_EVENT, onOpen);
    ready.add(name);
    if (requested.delete(name)) open();
    return () => {
      ready.delete(name);
      window.removeEventListener(OPEN_EVENT, onOpen);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [name, open]);

  return (
    <>
      <Link
        href={href}
        aria-label={triggerLabel}
        aria-haspopup="dialog"
        className={triggerClassName}
        data-testid={testId ? `${testId}-link` : undefined}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; // new tab still opens the page
          e.preventDefault();
          open();
        }}
      >
        {trigger}
      </Link>
      <dialog
        ref={ref}
        aria-label={title}
        data-lenis-prevent
        data-testid={testId}
        data-state={shown ? "open" : "closed"}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-espresso backdrop:bg-transparent"
        onCancel={(e) => {
          e.preventDefault(); // Esc: close with the slow slide instead of instantly
          close();
        }}
      >
        <div aria-hidden onClick={close} className={cn("absolute inset-0 bg-espresso/40 transition-opacity duration-[600ms] ease-out motion-reduce:transition-none", shown ? "opacity-100" : "opacity-0")} />
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 flex h-[75dvh] flex-col rounded-t-[28px] bg-ivory shadow-[0_-20px_60px_-30px_rgba(43,33,30,0.45)]",
            "sm:inset-y-0 sm:right-0 sm:left-auto sm:h-full sm:w-[440px] sm:rounded-t-none sm:rounded-l-[28px]",
            "transition-transform duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            shown ? "translate-y-0 sm:translate-x-0" : "translate-y-full sm:translate-x-full sm:translate-y-0",
          )}
          onClick={(e) => {
            // Any link inside closes the sheet (even one to the page you're already on).
            if ((e.target as HTMLElement).closest("a")) close();
          }}
        >
          <span aria-hidden className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-line sm:hidden" />
          <div className="flex shrink-0 items-center justify-between px-6 pt-3 pb-4 sm:pt-6">
            <h2 className="font-serif text-[28px] leading-none font-light">{title}</h2>
            <button type="button" aria-label={`Close ${title.toLowerCase()}`} className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-mist" onClick={close}>
              <X className="size-5" strokeWidth={1.4} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6">{children}</div>
          {footer ? <div className="shrink-0 border-t border-line px-6 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{footer}</div> : null}
        </div>
      </dialog>
    </>
  );
}
