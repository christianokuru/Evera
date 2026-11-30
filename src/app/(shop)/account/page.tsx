import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { SectionHead } from "@/components/store/bits";
import { StatusBadge } from "@/features/account/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { BuyAgainButton, ReorderButton } from "@/features/account/components/account-buttons";
import { OrderTracker } from "@/features/account/components/order-view";
import { SignedOut } from "@/features/account/components/signed-out";
import { activeOrder, latestQuiz, listMyOrders, orderDetail, reviewPrompts, runningLow } from "@/features/account/repository";
import { getCustomer } from "@/features/account/session";
import { getProductCardsByIds } from "@/features/catalogue/repository";
import { formatDate } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { type OrderStatus } from "@/lib/order-status";
import { isSkinType, SKIN_TYPE_LABEL } from "@/lib/skin";

async function Overview() {
  const me = await getCustomer();
  if (!me)
    return (
      <>
        <h1 className="sr-only">My account</h1>
        <SignedOut />
      </>
    );
  const [active, low, prompts, recent, quiz] = await Promise.all([
    activeOrder(me.id, me.email),
    runningLow(me.id, me.email),
    reviewPrompts(me.id, me.email),
    listMyOrders(me.id, me.email, 3),
    latestQuiz(me.id, me.email),
  ]);
  const activeEvents = active ? (await orderDetail(active.id)).events : [];
  const ritual = quiz ? await getProductCardsByIds(quiz.productIds) : [];
  const answers = quiz?.answers as { skin?: string; concerns?: string[] } | undefined;

  return (
    <div className="flex flex-col gap-14">
      <header>
        <p className="eyebrow">Welcome back</p>
        <h1 className="display-lg mt-3">
          Hello, <em>{me.name.split(" ")[0]}.</em>
        </h1>
        {me.isAdmin ? (
          <p className="mt-4 text-[14px]">
            You&rsquo;re the store admin.{" "}
            <Link href="/admin" className="underline decoration-gold underline-offset-4">
              Open the dashboard
            </Link>
          </p>
        ) : null}
      </header>

      {active ? (
        <section className="panel p-6 md:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="eyebrow">On its way</p>
              <p className="mt-1 font-serif text-[24px]">Order {active.number}</p>
            </div>
            <Link href={`/account/orders/${active.number}`} className={buttonVariants({ variant: "link" })}>
              Details
            </Link>
          </div>
          <OrderTracker status={active.status as OrderStatus} events={activeEvents} />
        </section>
      ) : null}

      {low.length ? (
        <section>
          <SectionHead eyebrow="Running low?" title="Time to restock" className="mb-6 md:mb-8" />
          <ul className="grid gap-4 sm:grid-cols-2">
            {low.map((p) => (
              <li key={p.product_id} className="flex items-center gap-4 rounded-[24px] bg-cream p-4">
                <span className="relative size-16 shrink-0 overflow-hidden rounded-[14px] bg-mist">{p.image ? <Image src={p.image} alt="" fill sizes="64px" className="object-cover" /> : null}</span>
                <span className="min-w-0 flex-1">
                  <Link href={`/product/${p.slug}`} className="block truncate font-serif text-[19px]">
                    {p.name}
                  </Link>
                  <span className="text-[12px] text-taupe">
                    Bought {formatDate(p.last_paid)}
                    {p.price_kobo ? ` · ${formatNaira(Number(p.price_kobo))}` : ""}
                  </span>
                </span>
                {p.variant_id ? <ReorderButton variantId={p.variant_id} disabled={!p.stock || Number(p.stock) < 1} /> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {prompts.length ? (
        <section>
          <SectionHead eyebrow="Your thoughts" title="How is it working?" className="mb-6 md:mb-8" />
          <ul className="grid gap-4 sm:grid-cols-2">
            {prompts.map((p) => (
              <li key={p.product_id}>
                <Link href={`/product/${p.slug}#reviews`} className="flex items-center gap-4 rounded-[24px] bg-cream p-4 hover:bg-mist">
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-[12px] bg-mist">{p.image ? <Image src={p.image} alt="" fill sizes="56px" className="object-cover" /> : null}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-[18px]">{p.name}</span>
                    <span className="text-[12px] text-taupe">Write a short review</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[28px] bg-blush p-6 md:p-8">
          <p className="eyebrow">Your skin profile</p>
          {quiz && answers?.skin ? (
            <>
              <p className="mt-3 font-serif text-[28px] leading-tight">
                {isSkinType(answers.skin) ? SKIN_TYPE_LABEL[answers.skin] : answers.skin} skin
              </p>
              <p className="mt-1 text-[14px]">Focusing on {(answers.concerns ?? []).map((c) => c.replace("-", " ")).join(" & ") || "balance"}</p>
              <p className="mt-4 text-[13px] text-espresso/70">Your ritual: {ritual.map((r) => r.name).join(" · ") || "see results"}</p>
              <Link href={`/quiz/results/${quiz.token}`} className={`${buttonVariants({ size: "sm" })} mt-6`}>
                See my ritual
              </Link>
            </>
          ) : (
            <>
              <p className="mt-3 font-serif text-[28px] leading-tight">Let&rsquo;s get to know your skin.</p>
              <p className="mt-1 text-[14px]">Four questions, and we&rsquo;ll build your ritual.</p>
              <Link href="/quiz" className={`${buttonVariants({ size: "sm" })} mt-6`}>
                Take the quiz
              </Link>
            </>
          )}
        </div>
        <div className="rounded-[28px] bg-cream p-6 md:p-8">
          <p className="eyebrow">Rewards</p>
          <p className="mt-3 font-serif text-[28px] leading-tight">Give ₦5,000, get ₦5,000.</p>
          <p className="mt-1 text-[14px] text-taupe">Share your code. When a friend places their first order, you both save.</p>
          <Link href="/account/rewards" className={`${buttonVariants({ size: "sm", variant: "outline" })} mt-6`}>
            My rewards
          </Link>
        </div>
      </section>

      <section>
        <SectionHead
          eyebrow="Recent orders"
          title="Your orders"
          className="mb-6 md:mb-8"
          link={
            recent.length ? (
              <Link href="/account/orders" className={buttonVariants({ variant: "link" })}>
                All orders
              </Link>
            ) : undefined
          }
        />
        {recent.length ? (
          <ul className="divide-y divide-line border-y border-line">
            {recent.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-4 py-4">
                <Link href={`/account/orders/${o.number}`} className="min-w-0 flex-1">
                  <span className="block font-serif text-[19px]">{o.number}</span>
                  <span className="text-[13px] text-taupe">
                    {formatDate(o.createdAt)} · {formatNaira(o.totalKobo)}
                  </span>
                </Link>
                <StatusBadge status={o.status} />
                <BuyAgainButton number={o.number} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-taupe">
            No orders yet.{" "}
            <Link href="/shop" className="text-espresso underline decoration-gold underline-offset-4">
              Discover the collection
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[28px] bg-mist" />}>
      <Overview />
    </Suspense>
  );
}
