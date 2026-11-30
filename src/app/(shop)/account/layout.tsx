import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSideNav, AccountTabBar } from "@/features/account/components/account-nav";

export const metadata: Metadata = { robots: { index: false }, title: { default: "My account", template: "%s · My account | Evéra" } };
export const instant = false;

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="container-page grid gap-10 pt-10 pb-24 md:grid-cols-[220px_1fr] md:gap-16 md:pt-14 md:pb-0">
      <aside className="md:sticky md:top-28 md:self-start">
        <p className="eyebrow hidden md:block">My account</p>
        <div className="mt-4">
          <Suspense fallback={null}>
            <AccountSideNav />
            <AccountTabBar />
          </Suspense>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
