"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, Heart, Home, Package, Settings } from "lucide-react";
import { cn } from "cn";

const ITEMS = [
  { href: "/account", label: "Overview", short: "Home", icon: Home },
  { href: "/account/orders", label: "Orders", short: "Orders", icon: Package },
  { href: "/account/rewards", label: "Rewards", short: "Rewards", icon: Gift },
  { href: "/account/favourites", label: "Favourites", short: "Saved", icon: Heart },
  { href: "/account/settings", label: "Settings & addresses", short: "Account", icon: Settings },
] as const;

const isActive = (pathname: string, href: string) => (href === "/account" ? pathname === href : pathname.startsWith(href) || (href === "/account/settings" && pathname.startsWith("/account/addresses")));

export function AccountSideNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Account" className="hidden flex-col md:flex">
      {ITEMS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={isActive(pathname, i.href) ? "page" : undefined}
          className="border-b border-line py-3.5 text-[13px] tracking-[0.16em] text-taupe uppercase transition-colors hover:text-espresso aria-[current=page]:text-espresso"
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

/** App-style bottom tab bar on phones. */
export function AccountTabBar() {
  const pathname = usePathname();
  return (
    <nav aria-label="Account" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ivory/95 pb-safe backdrop-blur md:hidden" data-testid="account-tabbar">
      <ul className="grid grid-cols-5">
        {ITEMS.map((i) => {
          const active = isActive(pathname, i.href);
          return (
            <li key={i.href}>
              <Link href={i.href} aria-current={active ? "page" : undefined} className={cn("flex flex-col items-center gap-1 pt-2.5 pb-1 text-[10px] tracking-[0.1em] uppercase", active ? "text-espresso" : "text-taupe")}>
                <i.icon className="size-5" strokeWidth={active ? 1.6 : 1.2} />
                {i.short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
