import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/store/bits";
import { buttonVariants } from "@/components/ui/button";
import { BuyAgainButton } from "@/features/account/components/account-buttons";
import { OrderView } from "@/features/account/components/order-view";
import { SignedOut } from "@/features/account/components/signed-out";
import { getMyOrder, orderDetail } from "@/features/account/repository";
import { getCustomer } from "@/features/account/session";
import { RetryPay } from "@/features/checkout/components/retry-pay";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Order" };

async function Order({ params }: { params: PageProps<"/account/orders/[number]">["params"] }) {
  const { number } = await params;
  const me = await getCustomer();
  if (!me) return <SignedOut next={`/account/orders/${number}`} />;
  const order = await getMyOrder(me.id, me.email, decodeURIComponent(number).slice(0, 24));
  if (!order)
    return (
      <EmptyState
        title="Order not found"
        action={
          <Link href="/account/orders" className={buttonVariants()}>
            All orders
          </Link>
        }
      />
    );
  const { items, events } = await orderDetail(order.id);
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Placed {formatDate(order.createdAt)}</p>
          <h1 className="display-md mt-2">{order.number}</h1>
        </div>
        <BuyAgainButton number={order.number} />
      </header>
      {order.status === "pending_payment" ? (
        <div className="flex flex-wrap items-center gap-4 rounded-[20px] bg-cream p-5">
          <p className="text-[15px]">Waiting for payment. Your items are held until {formatDate(order.paymentExpiresAt)}.</p>
          <RetryPay number={order.number} email={order.email} label="Complete payment" />
        </div>
      ) : null}
      <OrderView order={order} items={items} events={events} />
    </div>
  );
}

export default function OrderPage({ params }: PageProps<"/account/orders/[number]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[24px] bg-mist" />}>
      <Order params={params} />
    </Suspense>
  );
}
