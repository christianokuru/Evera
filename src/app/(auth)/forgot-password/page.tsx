import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { ForgotForm } from "@/features/auth/components/forms";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell title={<>Forgot your <em>password?</em></>} subtitle="Enter your email and we'll send you a link to choose a new one." image="/images/portrait-shoulder.webp" imageAlt="Woman with curly hair in soft light">
      <ForgotForm />
    </AuthShell>
  );
}
