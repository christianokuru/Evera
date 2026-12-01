"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Menu, Search, X } from "lucide-react";
import { Wordmark } from "@/components/brand/logo";
import { NAV, SEARCH_SUGGESTIONS } from "./nav";
import { openSheet } from "@/components/shared/sheet";
import { SearchForm } from "./search-form";

function useDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    ref.current?.close();
  }, [pathname]);
  return ref;
}

/**
 * Close after a link is tapped or a search is sent, even when only the query changes
 * (e.g. searching again from /shop), which the pathname effect above can't see.
 */
const closeOnUse = {
  onClick: (e: React.MouseEvent<HTMLDialogElement>) => {
    if ((e.target as HTMLElement).closest("a")) e.currentTarget.close();
  },
  onSubmit: (e: React.FormEvent<HTMLDialogElement>) => e.currentTarget.close(),
};

/** Full-screen menu on phones: the type is the design. */
export function MobileMenu() {
  const ref = useDialog();
  return (
    <>
      <button type="button" aria-label="Open menu" className="grid size-11 place-items-center rounded-full hover:bg-mist lg:hidden" onClick={() => ref.current?.showModal()}>
        <Menu className="size-5" strokeWidth={1.4} />
      </button>
      <dialog ref={ref} aria-label="Menu" className="m-0 h-dvh max-h-none w-full max-w-none bg-ivory p-0 text-espresso" {...closeOnUse}>
        <div className="flex h-full flex-col px-5 pt-3 pb-safe">
          <div className="flex items-center justify-between">
            <Wordmark className="text-[20px]" />
            <button type="button" aria-label="Close menu" className="grid size-11 place-items-center rounded-full hover:bg-mist" onClick={() => ref.current?.close()}>
              <X className="size-5" strokeWidth={1.4} />
            </button>
          </div>
          <SearchForm className="mt-6" />
          <nav aria-label="Main" className="mt-8 flex flex-col">
            {NAV.map((n, i) => (
              <Link key={n.href} href={n.href} className="flex items-baseline gap-4 border-b border-line py-4">
                <span className="eyebrow w-6">0{i + 1}</span>
                <span className="font-serif text-[34px] leading-none font-light">{n.label}</span>
              </Link>
            ))}
          </nav>
          <div className="mt-auto grid grid-cols-2 gap-3 pt-8 text-[14px]">
            <button
              type="button"
              className="chip col-span-2 justify-center"
              onClick={() => {
                ref.current?.close();
                openSheet("favourites");
              }}
            >
              Favourites
            </button>
            <Link href="/account" className="chip justify-center">
              My account
            </Link>
            <Link href="/track" className="chip justify-center">
              Track an order
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}

/** Search sheet with suggestion chips (Shop-style), for every screen size. */
export function SearchButton() {
  const ref = useDialog();
  return (
    <>
      <button type="button" aria-label="Search" className="grid size-11 place-items-center rounded-full hover:bg-mist" onClick={() => ref.current?.showModal()}>
        <Search className="size-[19px]" strokeWidth={1.4} />
      </button>
      <dialog ref={ref} aria-label="Search" className="mx-auto mt-0 mb-auto w-full max-w-none rounded-b-[28px] bg-ivory p-0 text-espresso backdrop:bg-espresso/40" {...closeOnUse}>
        <div className="container-page py-6 md:py-10">
          <div className="flex items-center gap-3">
            <SearchForm className="flex-1" autoFocus />
            <button type="button" aria-label="Close search" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-mist" onClick={() => ref.current?.close()}>
              <X className="size-5" strokeWidth={1.4} />
            </button>
          </div>
          <p className="eyebrow mt-6">Often searched</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {SEARCH_SUGGESTIONS.map((s) => (
              <Link key={s} href={`/shop?q=${encodeURIComponent(s)}`} className="chip">
                {s}
              </Link>
            ))}
          </div>
        </div>
      </dialog>
    </>
  );
}

/** Highlights the active top-level section. */
export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden items-center gap-8 lg:flex">
      {NAV.map((n) => {
        const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
        return (
          <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className="link-underline py-1 text-[12px] tracking-[0.2em] uppercase aria-[current=page]:bg-[length:100%_1px]">
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
