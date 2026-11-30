import type { Metadata } from "next";
import { Suspense } from "react";
import { getSession } from "@/features/auth/session";
import { QuizForm } from "@/features/growth/components/quiz-form";

export const metadata: Metadata = {
  title: "Skin quiz: find your skincare routine",
  description: "Four questions about your skin, and Evéra builds a routine for you. Made for melanin-rich skin in Nigeria.",
  alternates: { canonical: "/quiz" },
};

async function Quiz() {
  const session = await getSession();
  return <QuizForm signedIn={!!session?.user.emailVerified} />;
}

export default function QuizPage() {
  return (
    <div className="container-page py-12 md:py-20">
      <h1 className="eyebrow mb-10 text-center">The skin quiz</h1>
      <Suspense fallback={<div className="mx-auto h-96 max-w-3xl animate-pulse rounded-[28px] bg-mist" />}>
        <Quiz />
      </Suspense>
    </div>
  );
}
