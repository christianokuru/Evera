import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { SignInForm } from "@/features/auth/components/forms";

export const metadata: Metadata = { title: "Sign in", robots: { index: false }, alternates: { canonical: "/sign-in" } };

export default function SignInPage() {
  return (
    <AuthShell title={<>Welcome <em>back.</em></>} subtitle="Sign in to track orders, reorder favourites and use your rewards." image="/images/portrait-glow-profile.webp" imageAlt="Woman with glowing skin, eyes closed">
      <Suspense>
        <SignInForm />
      </Suspense>
    </AuthShell>
  );
}
