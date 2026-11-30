"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { BadgePercent, Boxes, ExternalLink, Gem, LayoutDashboard, Mail, Menu, MessageSquareText, Package, Settings, ShoppingBag, Tags, Truck, Users, X } from "lucide-react";
import { cn } from "cn";
import { Wordmark } from "@/components/brand/logo";
import { SignOutButton } from "@/features/auth/components/sign-out-button";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, badge: null },
  { href: "/admin/orders", label: "Orders", icon: Package, badge: "toShip" as const },
  { href: "/admin/products", label: "Products", icon: Gem, badge: null },
  { href: "/admin/categories", label: "Categories & concerns", icon: Tags, badge: null },
  { href: "/admin/rituals", label: "Rituals", icon: Boxes, badge: null },
  { href: "/admin/coupons", label: "Coupons", icon: BadgePercent, badge: null },
  { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText, badge: "reviews" as const },
  { href: "/admin/customers", label: "Customers", icon: Users, badge: null },
  { href: "/admin/abandoned", label: "Abandoned bags", icon: ShoppingBag, badge: null },
  { href: "/admin/shipping", label: "Delivery areas", icon: Truck, badge: null },
  { href: "/admin/subscribers", label: "Subscribers", icon: Mail, badge: null },
  { href: "/admin/settings", label: "Settings", icon: Settings, badge: null },
];

type Badges = { toShip: number; reviews: number };

function Links({ badges }: { badges: Badges }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-col gap-0.5">
      {NAV.map((n) => {
        const active = n.href === "/admin" ? path === "/admin" : path.startsWith(n.href);
        const count = n.badge ? badges[n.badge] : 0;
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn("flex h-11 items-center gap-3 rounded-full px-4 text-[14px]", active ? "bg-espresso text-ivory" : "text-espresso hover:bg-mist")}
          >
            <n.icon className="size-[17px] shrink-0" strokeWidth={1.4} />
            <span className="flex-1">{n.label}</span>
            {count ? (
              <span data-testid={`badge-${n.badge}`} className={cn("min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px]", active ? "bg-gold text-espresso" : "bg-blush")}>
                {count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

function Foot() {
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4 text-[13px]">
      <Link href="/" className="flex items-center gap-2 px-4">
        <ExternalLink className="size-4" strokeWidth={1.4} /> View store
      </Link>
      <SignOutButton className="self-start px-4" />
    </div>
  );
}

export function AdminSidebar({ badges }: { badges: Badges }) {
  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-line bg-cream p-4 lg:flex" data-testid="admin-sidebar">
      <Link href="/admin" className="flex items-baseline gap-3 px-4 pt-2">
        <Wordmark className="text-[19px]" />
        <span className="eyebrow">Admin</span>
      </Link>
      <div className="flex-1 overflow-y-auto">
        <Links badges={badges} />
      </div>
      <Foot />
    </aside>
  );
}

export function AdminTopBar({ badges }: { badges: Badges }) {
  const ref = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  useEffect(() => ref.current?.close(), [path]);
  return (
    <div className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-cream px-4 lg:hidden">
      <button type="button" aria-label="Open admin menu" className="-ml-2 grid size-11 place-items-center rounded-full" onClick={() => ref.current?.showModal()}>
        <Menu className="size-5" strokeWidth={1.4} />
      </button>
      <Link href="/admin" className="flex items-baseline gap-2">
        <Wordmark className="text-[17px]" />
        <span className="eyebrow">Admin</span>
      </Link>
      {badges.toShip ? (
        <Link href="/admin/orders?status=to_ship" className="ml-auto rounded-full bg-espresso px-3 py-1 text-[11px] text-ivory">
          {badges.toShip} to ship
        </Link>
      ) : null}
      <dialog ref={ref} aria-label="Admin menu" className="m-0 h-dvh max-h-none w-72 bg-cream p-4">
        <div className="flex h-full flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Evéra admin</span>
            <button type="button" aria-label="Close menu" className="grid size-10 place-items-center rounded-full hover:bg-mist" onClick={() => ref.current?.close()}>
              <X className="size-5" strokeWidth={1.4} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <Links badges={badges} />
          </div>
          <Foot />
        </div>
      </dialog>
    </div>
  );
}
