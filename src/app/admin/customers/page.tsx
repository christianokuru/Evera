import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader, Empty } from "@/features/admin/components/ui";
import { listCustomers } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatDate } from "@/lib/format";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = { title: "Customers" };
export const instant = false;

export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const rows = await listCustomers(q);
  return (
    <div className="flex flex-col gap-5">
      <AdminHeader title="Customers" sub="Accounts. Guest buyers appear on their orders." />
      <form className="flex gap-3" role="search">
        <input name="q" defaultValue={q} placeholder="Name or email" className="field h-11 max-w-sm" />
        <button className="h-11 rounded-full border border-espresso px-6 text-[11px] tracking-[0.2em] uppercase">Search</button>
      </form>
      {rows.length ? (
        <div className="overflow-x-auto rounded-[24px] bg-cream">
          <table className="w-full min-w-[640px] text-[14px]">
            <thead className="border-b border-line text-left text-[11px] tracking-[0.16em] text-taupe uppercase">
              <tr>
                <th className="p-3">Customer</th>
                <th className="p-3">Joined</th>
                <th className="p-3 text-right">Orders</th>
                <th className="p-3 text-right">Spent</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-b border-line last:border-0 hover:bg-mist">
                  <td className="p-3">
                    <Link href={`/admin/customers/${c.id}`} className="underline-offset-4 hover:underline">
                      {c.name}
                    </Link>
                    <span className="block text-taupe">
                      {c.email}
                      {c.verified ? "" : " · unverified"}
                    </span>
                  </td>
                  <td className="p-3">{formatDate(c.createdAt)}</td>
                  <td className="p-3 text-right">{c.orders}</td>
                  <td className="p-3 text-right">{formatNaira(c.spent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No customers {q ? "match" : "yet"}.</Empty>
      )}
    </div>
  );
}
