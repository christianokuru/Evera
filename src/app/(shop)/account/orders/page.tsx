import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/store/bits";
import { buttonVariants } from "@/components/ui/button";
import { BuyAgainButton } from "@/features/account/components/account-buttons";
import { SignedOut } from "@/features/account/components/signed-out";
import { StatusBadge } from "@/features/account/components/status-badge";
import { listMyOrders } from "@/features/account/repository";
import { getCustomer } from "@/features/account/session";
import { formatDate } from "@/lib/format";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = { title: "Orders" };

async function Orders() {
  const me = await getCustomer();
  if (!me) return <SignedOut next="/account/orders" />;
  const orders = await listMyOrders(me.id, me.email);
  if (!orders.length)
    return (
      <EmptyState
        title="No orders yet"
        body="When you place an order, you can follow it here."
        action={
          <Link href="/shop" className={buttonVariants()}>
            Shop the collection
          </Link>
        }
      />
    );
  return (
    <ul className="divide-y divide-line border-y border-line">
      {orders.map((o) => (
        <li key={o.id} className="flex flex-wrap items-center gap-4 py-5">
          <Link href={`/account/orders/${o.number}`} className="min-w-0 flex-1">
            <span className="block font-serif text-[21px]">{o.number}</span>
            <span className="text-[13px] text-taupe">
              {formatDate(o.createdAt)} · {formatNaira(o.totalKobo)}
            </span>
          </Link>
          <StatusBadge status={o.status} />
          <BuyAgainButton number={o.number} />
        </li>
      ))}
    </ul>
  );
}

export default function OrdersPage() {
  return (
    <>
      <h1 className="display-md mb-8">Orders</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[24px] bg-mist" />}>
        <Orders />
      </Suspense>
    </>
  );
}
