import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/store/bits";
import { buttonVariants } from "@/components/ui/button";
import { ProductCard } from "@/features/catalogue/components/product-card";
import { getProductCardsByIds } from "@/features/catalogue/repository";
import { quizByToken } from "@/features/growth/repository";
import { formatNaira } from "@/lib/money";
import { isSkinType, SKIN_TYPE_LABEL, STEP_LABEL, type Step } from "@/lib/skin";
import { QuizAddAll } from "@/features/growth/components/quiz-add-all";

export const metadata: Metadata = { title: "Your skin ritual", robots: { index: false } };

async function Results({ params }: { params: PageProps<"/quiz/results/[token]">["params"] }) {
  const { token } = await params;
  const r = /^[A-Za-z0-9_-]{8,40}$/.test(token) ? await quizByToken(token) : null;
  if (!r)
    return (
      <EmptyState
        title="We couldn't find that ritual"
        action={
          <Link href="/quiz" className={buttonVariants()}>
            Take the quiz
          </Link>
        }
      />
    );
  const products = await getProductCardsByIds(r.productIds);
  const answers = r.answers as { skin: string; concerns: string[]; sun: string };
  const total = products.reduce((n, p) => n + p.fromKobo, 0);
  const items = products.filter((p) => p.defaultVariantId && p.totalStock > 0).map((p) => ({ variantId: p.defaultVariantId!, qty: 1 }));
  return (
    <>
      <header className="mx-auto max-w-3xl text-center">
        <p className="eyebrow">Your ritual</p>
        <h1 className="display-lg mt-4">
          For <em>{isSkinType(answers.skin) ? SKIN_TYPE_LABEL[answers.skin].toLowerCase() : answers.skin}</em> skin, focused on {answers.concerns.map((c) => c.replace("-", " ")).join(" & ")}.
        </h1>
        {answers.sun !== "daily" ? <p className="lede mx-auto mt-5 max-w-xl">One gentle note: daily SPF will do more for your tone than any serum. We&rsquo;ve included one you&rsquo;ll love wearing.</p> : null}
      </header>
      <ol className="mt-14 grid grid-cols-2 gap-x-3 gap-y-12 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-7">
        {products.map((p, i) => (
          <li key={p.id}>
            <p className="eyebrow mb-3">
              Step {i + 1} · {STEP_LABEL[p.step as Step]}
            </p>
            <ProductCard p={p} />
          </li>
        ))}
      </ol>
      <div className="mt-14 flex flex-col items-center gap-4 text-center">
        <p className="text-[15px] text-taupe">Complete ritual · {formatNaira(total)}</p>
        <QuizAddAll items={items} />
      </div>
    </>
  );
}

export default function ResultsPage({ params }: PageProps<"/quiz/results/[token]">) {
  return (
    <div className="container-page py-12 md:py-20">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[28px] bg-mist" />}>
        <Results params={params} />
      </Suspense>
    </div>
  );
}
