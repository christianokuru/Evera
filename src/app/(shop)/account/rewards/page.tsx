import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge } from "@/components/store/bits";
import { ShareReferral } from "@/features/account/components/account-buttons";
import { SignedOut } from "@/features/account/components/signed-out";
import { getOrCreateReferralCode, referralStats, rewardsWallet } from "@/features/account/repository";
import { getCustomer } from "@/features/account/session";
import { REFERRAL_MIN_SUBTOTAL_KOBO } from "@/features/checkout/pricing";
import { formatDate } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = { title: "Rewards" };

function maskEmail(e: string) {
  const [u, d] = e.split("@");
  return `${u.slice(0, 2)}${"•".repeat(Math.max(1, u.length - 2))}@${d}`;
}

async function Rewards() {
  const me = await getCustomer();
  if (!me) return <SignedOut next="/account/rewards" />;
  const [code, wallet, friends] = await Promise.all([getOrCreateReferralCode(me.id, me.name), rewardsWallet(me.id, me.email), referralStats(me.id)]);
  const earned = friends.reduce((n, f) => n + (f.value ?? 0), 0);
  return (
    <div className="flex flex-col gap-12">
      <section className="rounded-[28px] bg-espresso p-7 text-ivory md:p-10">
        <p className="text-[11px] tracking-[0.28em] text-ivory/60 uppercase">Your referral code</p>
        <p className="mt-4 font-serif text-[clamp(2.4rem,9vw,4rem)] leading-none tracking-[0.12em]" data-testid="referral-code">
          {code}
        </p>
        <p className="mt-4 max-w-md text-[15px] text-ivory/80">
          Friends save {formatNaira(500000)} on their first order over {formatNaira(REFERRAL_MIN_SUBTOTAL_KOBO)}. When they order, you get {formatNaira(500000)} too.
        </p>
        <div className="mt-6 [&_a]:border-ivory/40 [&_a]:text-ivory [&_button]:border-ivory/40 [&_button]:text-ivory">
          <ShareReferral code={code} url={`${siteConfig.url}/sign-up?ref=${encodeURIComponent(code)}`} />
        </div>
      </section>

      <section>
        <h2 className="display-sm mb-5">Your codes</h2>
        {wallet.length ? (
          <ul className="grid gap-4 sm:grid-cols-2">
            {wallet.map((w) => (
              <li key={w.code} className="flex items-center justify-between gap-4 rounded-[24px] bg-cream p-5">
                <div>
                  <p className="eyebrow">{w.label}</p>
                  <p className="mt-1 font-serif text-[24px] tracking-[0.08em]">{w.code}</p>
                  <p className="text-[13px] text-taupe">{w.detail}</p>
                </div>
                <Badge tone={w.status === "Ready" ? "dark" : "light"}>{w.status}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-taupe">No codes yet. Share yours above to earn your first reward.</p>
        )}
      </section>

      <section>
        <h2 className="display-sm mb-5">Friends who ordered</h2>
        {friends.length ? (
          <>
            <p className="mb-4 text-[14px] text-taupe">You&rsquo;ve earned {formatNaira(earned)} in rewards. Thank you.</p>
            <ul className="divide-y divide-line border-y border-line">
              {friends.map((f) => (
                <li key={f.refereeEmail} className="flex justify-between gap-4 py-3 text-[14px]">
                  <span>{maskEmail(f.refereeEmail)}</span>
                  <span className="text-taupe">
                    {formatDate(f.createdAt)} · {f.code ?? "reward"}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-taupe">When a friend places their first order with your code, they&rsquo;ll appear here.</p>
        )}
      </section>
    </div>
  );
}

export default function RewardsPage() {
  return (
    <>
      <h1 className="display-md mb-8">Rewards</h1>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-[28px] bg-mist" />}>
        <Rewards />
      </Suspense>
    </>
  );
}
