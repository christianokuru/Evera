import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "cn";
import { PushCard } from "@/features/admin/components/push-card";
import { AdminHeader, Card, Empty } from "@/features/admin/components/ui";
import { dashboardStats } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatDate } from "@/lib/format";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = { title: "Dashboard" };
export const instant = false;

const RANGES = [7, 30, 90] as const;

function Stat({ label, value, sub, href }: { label: string; value: string; sub?: string; href?: string }) {
  const body = (
    <>
      <p className="eyebrow">{label}</p>
      <p className="mt-3 font-serif text-[clamp(1.6rem,6vw,2.3rem)] leading-none" data-testid={`stat-${label.toLowerCase().replace(/\s+/g, "-")}`}>
        {value}
      </p>
      {sub ? <p className="mt-2 text-[13px] text-taupe">{sub}</p> : null}
    </>
  );
  return href ? (
    <Link href={href} className="rounded-[24px] bg-cream p-5 transition-shadow hover:shadow-[var(--shadow-lift)]">
      {body}
    </Link>
  ) : (
    <div className="rounded-[24px] bg-cream p-5">{body}</div>
  );
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-NG", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const LINKS = [
  ["Google Analytics 4", process.env.NEXT_PUBLIC_GA_ID ? "https://analytics.google.com/analytics/web/" : "https://analytics.google.com/", process.env.NEXT_PUBLIC_GA_ID ? `Property ${process.env.NEXT_PUBLIC_GA_ID}` : "Add NEXT_PUBLIC_GA_ID to start"],
  ["Microsoft Clarity", "https://clarity.microsoft.com/", process.env.NEXT_PUBLIC_CLARITY_ID ? "Heatmaps & recordings" : "Add NEXT_PUBLIC_CLARITY_ID to start"],
  ["Cloudflare Web Analytics", "https://dash.cloudflare.com/?to=/:account/web-analytics", "Cookie-free visits, pages, countries, Core Web Vitals"],
] as const;

export default async function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const days = RANGES.find((r) => String(r) === sp.range) ?? 30;
  const st = await dashboardStats(days);
  const max = Math.max(1, ...st.series.map((d) => d.revenue));

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader
        title={`${greeting()}, ${session.user.name.split(" ")[0]}`}
        sub={formatDate(new Date())}
        actions={
          <nav aria-label="Range" className="inline-flex rounded-full bg-cream p-1" data-testid="range-switch">
            {RANGES.map((r) => (
              <Link key={r} href={`/admin?range=${r}`} aria-current={r === days ? "page" : undefined} className={cn("rounded-full px-4 py-2 text-[13px]", r === days ? "bg-espresso text-ivory" : "hover:bg-mist")}>
                {r} days
              </Link>
            ))}
          </nav>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <Stat label="Revenue" value={formatNaira(st.revenue)} sub={`Last ${days} days`} />
        <Stat label="Orders" value={String(st.paidOrders)} sub={`${st.allOrders} placed, incl. unpaid`} href="/admin/orders" />
        <Stat label="Average order" value={formatNaira(st.aov)} />
        <Stat label="To ship" value={String(st.toShip)} sub="Confirmed + preparing" href="/admin/orders?status=to_ship" />
        <Stat label="Customers" value={String(st.customers)} sub={`+${st.newCustomers} new`} href="/admin/customers" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <Card title="Daily sales (₦)" action={<span className="text-[13px] text-taupe">Peak {formatNaira(max)}</span>}>
          <div data-testid="sales-chart" className="flex h-56 items-end gap-[2px] border-b border-line" role="img" aria-label={`Daily revenue for the last ${days} days`}>
            {st.series.map((d) => (
              <div key={d.day} className="group relative flex h-full min-w-0 flex-1 items-end">
                <div className="w-full rounded-t-[3px] bg-espresso transition group-hover:bg-gold" style={{ height: `${d.revenue ? Math.max(2, (d.revenue / max) * 100) : 0}%` }} />
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-full bg-espresso px-3 py-1 text-[11px] whitespace-nowrap text-ivory group-hover:block">
                  {d.day}: {formatNaira(d.revenue)} · {d.orders} order{d.orders === 1 ? "" : "s"}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-taupe">
            <span>{st.series[0]?.day}</span>
            <span>{st.series.at(-1)?.day}</span>
          </div>
        </Card>
        <PushCard vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2 2xl:grid-cols-3">
        <Card title="Best sellers">
          {st.best.length ? (
            <ol className="divide-y divide-line">
              {st.best.map((b, i) => (
                <li key={b.name} className="flex items-center gap-3 py-2.5 text-[14px]">
                  <span className="grid size-7 place-items-center rounded-full bg-blush text-[12px]">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{b.name}</span>
                  <span className="text-taupe">{b.qty} sold</span>
                  <span className="w-24 text-right">{formatNaira(b.revenue)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <Empty>No paid orders in this range yet.</Empty>
          )}
        </Card>
        <Card
          title="Low stock"
          action={
            <Link href="/admin/products" className="text-[13px] underline decoration-gold underline-offset-4">
              Edit stock
            </Link>
          }
        >
          {st.low.length ? (
            <ul className="divide-y divide-line">
              {st.low.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                  <Link href={`/admin/products/${v.productId}`} className="min-w-0 truncate">
                    {v.product} <span className="text-taupe">· {v.variant}</span>
                  </Link>
                  <span className={cn("rounded-full px-2.5 py-1 text-[11px]", v.stock === 0 ? "bg-espresso text-ivory" : "bg-blush")}>{v.stock === 0 ? "Sold out" : `${v.stock} left`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Everything is well stocked.</Empty>
          )}
        </Card>
        <Card title="Analytics">
          <div className="flex flex-col gap-3">
            {LINKS.map(([name, href, sub]) => (
              <a key={name} href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-[16px] border border-line p-3 hover:bg-mist">
                <span className="flex-1">
                  <span className="block text-[14px]">{name}</span>
                  <span className="text-[12px] text-taupe">{sub}</span>
                </span>
                <ArrowUpRight className="size-4" strokeWidth={1.4} />
              </a>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
