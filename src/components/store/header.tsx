import Link from "next/link";
import { Suspense } from "react";
import { Heart, ShoppingBag, User } from "lucide-react";
import { Wordmark } from "@/components/brand/logo";
import { getSession, isAdminSession } from "@/features/auth/session";
import { cartCount, getCurrentCartLines } from "@/features/cart/service";
import { initials } from "@/lib/format";
import { MobileMenu, NavLinks, SearchButton } from "./header-menus";

const iconBtn = "relative grid size-11 place-items-center rounded-full hover:bg-mist";

async function BagLink() {
  const count = cartCount(await getCurrentCartLines());
  return (
    <Link href="/cart" className={iconBtn} aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`} data-testid="bag-link">
      <ShoppingBag className="size-[19px]" strokeWidth={1.4} />
      {count > 0 ? (
        <span data-testid="bag-count" className="absolute top-1.5 right-1 grid min-w-[18px] place-items-center rounded-full bg-espresso px-1 text-[10px] leading-[18px] text-ivory">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}

const BagFallback = () => (
  <Link href="/cart" className={iconBtn} aria-label="Bag">
    <ShoppingBag className="size-[19px]" strokeWidth={1.4} />
  </Link>
);

/** Person icon signed out, initials for customers, an ADMIN pill for the admin. */
async function AccountLink() {
  const session = await getSession();
  if (isAdminSession(session)) {
    return (
      <Link href="/admin" className="ml-1 rounded-full bg-espresso px-3 py-1.5 text-[10px] tracking-[0.2em] text-ivory" aria-label="Admin dashboard">
        ADMIN
      </Link>
    );
  }
  if (session?.user.emailVerified) {
    return (
      <Link href="/account" className={iconBtn} aria-label="My account">
        <span className="grid size-8 place-items-center rounded-full bg-blush text-[11px] tracking-wider">{initials(session.user.name)}</span>
      </Link>
    );
  }
  return <AccountFallback />;
}

const AccountFallback = () => (
  <Link href="/sign-in" className={iconBtn} aria-label="Sign in">
    <User className="size-[19px]" strokeWidth={1.4} />
  </Link>
);

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-ivory/90 backdrop-blur-md">
      <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 md:h-[72px]">
        <div className="flex items-center gap-1">
          <Suspense fallback={<span className="size-11 lg:hidden" />}>
            <MobileMenu />
          </Suspense>
          <Link href="/" aria-label="Evéra home" className="hidden lg:inline-flex">
            <Wordmark className="text-[22px]" />
          </Link>
        </div>
        <div className="flex justify-center">
          <Link href="/" aria-label="Evéra home" className="lg:hidden">
            <Wordmark className="text-[19px]" />
          </Link>
          <Suspense fallback={null}>
            <NavLinks />
          </Suspense>
        </div>
        <div className="flex items-center justify-end">
          <Suspense fallback={<span className="size-11" />}>
            <SearchButton />
          </Suspense>
          <Link href="/account/favourites" className={`${iconBtn} hidden sm:grid`} aria-label="Favourites">
            <Heart className="size-[19px]" strokeWidth={1.4} />
          </Link>
          <span className="hidden sm:contents">
            <Suspense fallback={<AccountFallback />}>
              <AccountLink />
            </Suspense>
          </span>
          <Suspense fallback={<BagFallback />}>
            <BagLink />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
