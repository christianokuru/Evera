import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { ResetForm } from "@/features/auth/components/forms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function ResetPage() {
  return (
    <AuthShell title={<>Choose a <em>new password.</em></>} image="/images/portrait-shoulder.webp" imageAlt="Woman with curly hair in soft light">
      <Suspense>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
