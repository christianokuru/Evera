import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { SignUpForm } from "@/features/auth/components/forms";

export const metadata: Metadata = { title: "Create your account", robots: { index: false }, alternates: { canonical: "/sign-up" } };

export default function SignUpPage() {
  return (
    <AuthShell title={<>Join <em>Evéra.</em></>} subtitle="Saved addresses, order tracking, rewards and a ritual built around your skin." image="/images/portrait-rose.webp" imageAlt="Portrait of a woman with deep brown skin">
      <Suspense>
        <SignUpForm />
      </Suspense>
    </AuthShell>
  );
}
