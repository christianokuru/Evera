import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/store/page-header";
import { OrderView } from "@/features/account/components/order-view";
import { findOrderForGuest, orderDetail } from "@/features/account/repository";
import { RetryPay } from "@/features/checkout/components/retry-pay";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { emailSchema } from "@/lib/validation";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Track your Evéra order with your order number and email.",
  alternates: { canonical: "/track" },
};

async function Result({ searchParams }: { searchParams: PageProps<"/track">["searchParams"] }) {
  const sp = await searchParams;
  const number = typeof sp.number === "string" ? sp.number.trim().toUpperCase().slice(0, 24) : "";
  const emailRaw = typeof sp.email === "string" ? sp.email : "";
  const form = (
    <form method="get" className="panel grid max-w-xl gap-5 p-6 md:p-8">
      <div>
        <label htmlFor="tr-number" className="label">
          Order number
        </label>
        <input id="tr-number" name="number" required defaultValue={number} placeholder="EV-XXXX-XXXX" className="field uppercase" autoComplete="off" />
      </div>
      <div>
        <label htmlFor="tr-email" className="label">
          Email used at checkout
        </label>
        <input id="tr-email" name="email" type="email" required defaultValue={emailRaw} className="field" autoComplete="email" />
      </div>
      <Button type="submit" className="justify-self-start">
        Track order
      </Button>
    </form>
  );
  if (!number || !emailRaw) return form;

  const email = emailSchema.safeParse(emailRaw);
  let error: string | null = null;
  let found: Awaited<ReturnType<typeof findOrderForGuest>> | null = null;
  try {
    await enforceRateLimit("track", 10, 600);
    found = email.success ? await findOrderForGuest(number, email.data) : null;
    if (!found) error = "We couldn't find an order with that number and email. Check both and try again.";
  } catch (e) {
    error = e instanceof RateLimitError ? e.message : "Something went wrong. Please try again.";
  }
  if (!found)
    return (
      <div className="flex flex-col gap-6">
        <p role="alert" className="max-w-xl rounded-[16px] bg-blush p-4 text-[14px]">
          {error}
        </p>
        {form}
      </div>
    );
  const { items, events } = await orderDetail(found.id);
  return (
    <div className="flex flex-col gap-8">
      <h2 className="display-sm">Order {found.number}</h2>
      {found.status === "pending_payment" ? (
        <div className="flex flex-wrap items-center gap-4 rounded-[20px] bg-cream p-5">
          <p className="text-[15px]">This order is waiting for payment.</p>
          <RetryPay number={found.number} email={found.email} label="Complete payment" />
        </div>
      ) : null}
      <OrderView order={found} items={items} events={events} />
    </div>
  );
}

export default function TrackPage({ searchParams }: PageProps<"/track">) {
  return (
    <div className="container-page">
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Track an order", path: "/track" },
        ]}
        eyebrow="Order care"
        title={
          <>
            Where is <em>my order?</em>
          </>
        }
        lede="Enter the order number from your confirmation email and the email you used at checkout."
      />
      <Suspense fallback={<div className="h-72 max-w-xl animate-pulse rounded-[28px] bg-mist" />}>
        <Result searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
