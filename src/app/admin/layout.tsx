import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSidebar, AdminTopBar } from "@/features/admin/components/admin-nav";
import { sidebarBadges } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin | Evéra" }, robots: { index: false, follow: false } };

// Auth-gated and per request: allowed to block on the server.
export const instant = false;

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin(); // 404 for guests and customers (every page and action checks again)
  const badges = await sidebarBadges();
  return (
    <div className="flex min-h-dvh bg-ivory print:bg-white">
      <Suspense fallback={<div className="hidden w-64 shrink-0 bg-cream lg:block" />}>
        <AdminSidebar badges={badges} />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<div className="h-14 bg-cream lg:hidden" />}>
          <AdminTopBar badges={badges} />
        </Suspense>
        <main className="w-full min-w-0 flex-1 px-4 py-6 md:px-8 md:py-10 2xl:px-14 print:p-0">{children}</main>
      </div>
    </div>
  );
}
