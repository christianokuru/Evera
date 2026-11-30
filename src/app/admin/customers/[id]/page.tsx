import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/features/account/components/status-badge";
import { AdminHeader, Card, Empty } from "@/features/admin/components/ui";
import { customerProfile } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatDate } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { REVENUE_STATUSES } from "@/lib/order-status";
import { isSkinType, SKIN_TYPE_LABEL } from "@/lib/skin";

export const metadata: Metadata = { title: "Customer" };
export const instant = false;

export default async function CustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const data = await customerProfile(decodeURIComponent(id).slice(0, 64));
  if (!data) notFound();
  const { user: u, orders, addresses, profile, quiz, favourites } = data;
  const paid = orders.filter((o) => (REVENUE_STATUSES as readonly string[]).includes(o.status));
  const spent = paid.reduce((n, o) => n + o.totalKobo, 0);
  const answers = quiz?.answers as { skin?: string; concerns?: string[] } | undefined;
  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title={u.name} sub={`${u.email} · joined ${formatDate(u.createdAt)}${u.emailVerified ? "" : " · email not verified"}`} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <p className="eyebrow">Paid orders</p>
          <p className="mt-2 font-serif text-[30px]">{paid.length}</p>
        </Card>
        <Card>
          <p className="eyebrow">Spent (NGN)</p>
          <p className="mt-2 font-serif text-[30px]">{formatNaira(spent)}</p>
        </Card>
        <Card>
          <p className="eyebrow">Phone</p>
          <p className="mt-2 text-[15px]">{profile?.phone ?? orders[0]?.phone ?? "—"}</p>
        </Card>
        <Card>
          <p className="eyebrow">Marketing</p>
          <p className="mt-2 text-[15px]">{profile?.marketingOptIn ? "Subscribed" : "Not subscribed"}</p>
        </Card>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <Card title="Orders">
          {orders.length ? (
            <ul className="divide-y divide-line text-[14px]">
              {orders.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-3 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="min-w-0 flex-1 underline-offset-4 hover:underline">
                    {o.number} <span className="text-taupe">· {formatDate(o.createdAt)}</span>
                  </Link>
                  <StatusBadge status={o.status} />
                  <span className="w-24 text-right">{formatNaira(o.totalKobo)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No orders yet.</Empty>
          )}
        </Card>
        <div className="flex flex-col gap-6">
          <Card title="Favourite products">
            {favourites.length ? (
              <ul className="space-y-1.5 text-[14px]">
                {favourites.map((f) => (
                  <li key={f.name} className="flex justify-between">
                    <span>{f.name}</span>
                    <span className="text-taupe">
                      {f.times}× · {f.qty} units
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-taupe">Nothing yet.</p>
            )}
          </Card>
          <Card title="Skin profile">
            {answers?.skin ? (
              <p className="text-[14px]">
                {isSkinType(answers.skin) ? SKIN_TYPE_LABEL[answers.skin] : answers.skin} skin · {(answers.concerns ?? []).join(", ")}
              </p>
            ) : (
              <p className="text-[14px] text-taupe">Hasn&rsquo;t taken the quiz.</p>
            )}
          </Card>
          <Card title="Addresses">
            {addresses.length ? (
              <ul className="space-y-3 text-[14px]">
                {addresses.map((a) => (
                  <li key={a.id}>
                    {a.label}: {a.line1}, {a.city}, {a.state}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-taupe">None saved.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
