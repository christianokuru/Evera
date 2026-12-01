import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { Monogram } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { orderDetail } from "@/features/account/repository";
import { BagCleared } from "@/features/cart/components/bag-cleared";
import { clearCart, readCartId } from "@/features/cart/service";
import { PurchaseTracker, RefreshSoon } from "@/features/checkout/components/purchase-tracker";
import { RetryPay } from "@/features/checkout/components/retry-pay";
import { findOrder, findOrderByNumber, findPaymentByReference } from "@/features/checkout/repository";
import { settlePayment } from "@/features/checkout/service";
import { formatNaira } from "@/lib/money";
import { PAID_STATUSES, type OrderStatus } from "@/lib/order-status";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

/**
 * The redirect from Paystack is never trusted: we look up OUR payment by the
 * reference and verify it server-to-server before showing anything as paid.
 */
async function Complete({ searchParams }: { searchParams: PageProps<"/checkout/complete">["searchParams"] }) {
  const sp = await searchParams;
  // Paystack sends ?trxref=…&reference=… (a value may repeat); take the first non-empty one.
  const pick = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 80) || null;
  const reference = pick(sp.reference) ?? pick(sp.trxref);
  const lastOrder = (await cookies()).get("ev_last_order")?.value ?? null;

  let order = null;
  let outcome: string | null = null;
  if (reference) {
    const pay = await findPaymentByReference(reference);
    if (pay) {
      try {
        outcome = (await settlePayment(reference)).outcome;
      } catch (e) {
        console.warn("[complete] verify failed", e);
      }
      order = await findOrder(pay.orderId);
    }
  } else if (lastOrder) {
    order = await findOrderByNumber(lastOrder);
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-lg py-20 text-center">
        <h1 className="display-md">We couldn&rsquo;t find that payment</h1>
        <p className="lede mt-4">If you were charged, don&rsquo;t worry: your order is safe and we&rsquo;ll email you. You can also track it with your order number.</p>
        <Link href="/track" className={`${buttonVariants()} mt-8`}>
          Track an order
        </Link>
      </div>
    );
  }

  const paid = (PAID_STATUSES as readonly string[]).includes(order.status);
  const { items } = await orderDetail(order.id);
  if (paid) {
    const cartId = await readCartId();
    if (cartId) await clearCart(cartId);
  }

  const status = order.status as OrderStatus;
  return (
    <div className="mx-auto max-w-2xl py-14 text-center md:py-20">
      <Monogram className="mx-auto w-12" />
      {paid ? (
        <>
          <BagCleared />
          <PurchaseTracker number={order.number} value={order.totalKobo / 100} items={items.map((i) => ({ item_id: String(i.variantId ?? i.bundleId ?? i.id), item_name: i.name, price: i.unitKobo / 100, quantity: i.qty }))} />
          <p className="eyebrow mt-10">Order {order.number}</p>
          <h1 className="display-lg mt-4">
            Thank you, <em>{order.name.split(" ")[0]}.</em>
          </h1>
          <p className="lede mx-auto mt-5 max-w-md">
            Your payment of {formatNaira(order.totalKobo)} is confirmed. A receipt is on its way to {order.email}. We&rsquo;ll wrap your order by hand and send it {order.etaText ?? "shortly"}.
          </p>
        </>
      ) : status === "pending_payment" && outcome === "failed" ? (
        <>
          <p className="eyebrow mt-10">Order {order.number}</p>
          <h1 className="display-md mt-4">Your payment didn&rsquo;t go through</h1>
          <p className="lede mx-auto mt-5 max-w-md">Nothing was charged. Your items are still held for you, so you can try again with the same or another card, a bank transfer or USSD.</p>
          <div className="mt-8 flex justify-center">
            <RetryPay number={order.number} email={order.email} label="Try payment again" />
          </div>
        </>
      ) : status === "pending_payment" ? (
        <>
          <RefreshSoon />
          <p className="eyebrow mt-10">Order {order.number}</p>
          <h1 className="display-md mt-4">Confirming your payment…</h1>
          <p className="lede mx-auto mt-5 max-w-md">This usually takes a few seconds. If you closed the payment page, you can finish paying below. Your items are held for 60 minutes.</p>
          <div className="mt-8 flex justify-center">
            <RetryPay number={order.number} email={order.email} label="Complete payment" />
          </div>
        </>
      ) : (
        <>
          <p className="eyebrow mt-10">Order {order.number}</p>
          <h1 className="display-md mt-4">This order wasn&rsquo;t completed</h1>
          <p className="lede mx-auto mt-5 max-w-md">The payment window closed or the order was cancelled, so nothing was charged. Your bag is still saved.</p>
          <Link href="/cart" className={`${buttonVariants()} mt-8`}>
            Return to my bag
          </Link>
        </>
      )}

      <ul className="mx-auto mt-12 max-w-md divide-y divide-line border-y border-line text-left">
        {items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4 py-3 text-[15px]">
            <span>
              {i.name} <span className="text-taupe">· {i.size} × {i.qty}</span>
            </span>
            <span>{formatNaira(i.unitKobo * i.qty)}</span>
          </li>
        ))}
        <li className="flex justify-between py-3 font-serif text-[22px]">
          <span>Total</span>
          <span>{formatNaira(order.totalKobo)}</span>
        </li>
      </ul>

      {paid ? (
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          {order.userId ? (
            <Link href={`/account/orders/${order.number}`} className={buttonVariants()}>
              Track my order
            </Link>
          ) : (
            <>
              <Link href={`/sign-up?email=${encodeURIComponent(order.email)}`} className={buttonVariants()}>
                Create an account to track it
              </Link>
              <Link href={`/track?number=${encodeURIComponent(order.number)}&email=${encodeURIComponent(order.email)}`} className={buttonVariants({ variant: "outline" })}>
                Track as guest
              </Link>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function CompletePage({ searchParams }: PageProps<"/checkout/complete">) {
  return (
    <div className="container-page">
      <Suspense fallback={<div className="mx-auto my-20 h-80 max-w-2xl animate-pulse rounded-[28px] bg-mist" />}>
        <Complete searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
