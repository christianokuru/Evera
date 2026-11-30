"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { authClient } from "../client";
import { authErrorMessage } from "@/lib/auth-errors";
import { PASSWORD_MIN, PASSWORD_TOO_WEAK, safeNext } from "@/lib/validation";
import { Button, buttonVariants } from "@/components/ui/button";
import { PasswordField, inputClass } from "./password-field";

/** Full navigation (the post-auth hop is a route handler that decides admin vs customer). */
function go(path: string) {
  window.location.assign(new URL(path, window.location.origin).toString());
}

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full">
      {pending ? <Loader2 className="size-4 animate-spin" /> : null}
      {children}
    </Button>
  );
}

function FormError({ error }: { error: string | null }) {
  return error ? <p className="rounded-[16px] bg-blush p-4 text-[14px]" role="alert" data-testid="auth-error">{error}</p> : null;
}

export function SignInForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "/account");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(params.get("error") ? "That link has expired. Sign in to get a new one." : null);
  const [pending, start] = useTransition();
  const after = `/auth/after?next=${encodeURIComponent(next)}`;

  return (
    <form
      className="flex flex-col gap-4"
      data-testid="sign-in-form"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const { error } = await authClient.signIn.email({ email, password, callbackURL: after });
          if (error) setError(authErrorMessage(error));
          else go(after);
        });
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="label mb-0">Email</span>
        <input type="email" name="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </label>
      <PasswordField value={password} onChange={setPassword} />
      <Link href="/forgot-password" className="-mt-1 w-fit text-[13px] underline decoration-gold underline-offset-4">Forgot password?</Link>
      <FormError error={error} />
      <Submit pending={pending}>Sign in</Submit>
      <p className="text-center text-[14px] text-taupe">
        New here? <Link href={`/sign-up${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="underline decoration-gold underline-offset-4">Create an account</Link>
      </p>
    </form>
  );
}

export function SignUpForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "/account");
  const ref = params.get("ref");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(params.get("email")?.slice(0, 254) ?? "");
  const [password, setPassword] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  if (sent) {
    return (
      <div className="panel flex flex-col items-start gap-3 p-7" data-testid="check-email">
        <MailCheck className="size-8 text-gold" strokeWidth={1.2} />
        <p className="display-sm">Check your inbox</p>
        <p className="text-taupe">We sent a confirmation link to <strong>{email}</strong>. Tap it to finish creating your account.</p>
        <p className="text-[13px] text-taupe">Can&apos;t find it? Check spam, or <Link href="/sign-in" className="underline decoration-gold underline-offset-4">sign in</Link> to get a new link.</p>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      data-testid="sign-up-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        setPwError(null);
        if (name.trim().length < 2) return setError("Enter your name.");
        if (password.length < PASSWORD_MIN) return setPwError(PASSWORD_TOO_WEAK);
        start(async () => {
          const after = `/auth/after?next=${encodeURIComponent(ref ? `/account/rewards?joined=1` : next)}`;
          const { error } = await authClient.signUp.email({ name: name.trim(), email, password, callbackURL: after });
          if (error) {
            if (error.code === "PASSWORD_TOO_SHORT") setPwError(PASSWORD_TOO_WEAK);
            else setError(authErrorMessage(error));
          } else setSent(true);
        });
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="label mb-0">Full name</span>
        <input name="name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="label mb-0">Email</span>
        <input type="email" name="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </label>
      <PasswordField value={password} onChange={(v) => { setPassword(v); if (pwError && v.length >= PASSWORD_MIN) setPwError(null); }} meter autoComplete="new-password" error={pwError} />
      {ref ? <p className="rounded-[16px] bg-blush p-4 text-[14px]">A friend invited you. Use code <strong>{ref.toUpperCase().slice(0, 20)}</strong> at checkout for ₦5,000 off your first order of ₦25,000 or more.</p> : null}
      <FormError error={error} />
      <Submit pending={pending}>Create account</Submit>
      <p className="text-center text-[12px] text-taupe">
        By continuing you agree to our <Link href="/terms" className="underline decoration-gold underline-offset-4">terms</Link> and <Link href="/privacy" className="underline decoration-gold underline-offset-4">privacy policy</Link>.
      </p>
      <p className="text-center text-[14px] text-taupe">Already have an account? <Link href="/sign-in" className="underline decoration-gold underline-offset-4">Sign in</Link></p>
    </form>
  );
}

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (sent) {
    return (
      <div className="panel flex flex-col items-start gap-3 p-7">
        <MailCheck className="size-8 text-gold" strokeWidth={1.2} />
        <p className="text-taupe">If an account exists for <strong>{email}</strong>, a reset link is on its way. It expires in 1 hour.</p>
      </div>
    );
  }
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
          if (error && error.status === 429) setError(authErrorMessage(error));
          else setSent(true); // never reveal whether the email exists
        });
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="label mb-0">Email</span>
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </label>
      <FormError error={error} />
      <Submit pending={pending}>Send reset link</Submit>
      <Link href="/sign-in" className="text-center text-[14px] underline decoration-gold underline-offset-4">Back to sign in</Link>
    </form>
  );
}

export function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(params.get("error") ? authErrorMessage({ code: "INVALID_TOKEN" }) : null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  if (!token && !error) return <FormError error={authErrorMessage({ code: "INVALID_TOKEN" })} />;
  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-[16px] bg-cream p-4">Password updated. You&apos;ve been signed out everywhere for safety.</p>
        <Link href="/sign-in" className={buttonVariants({ size: "lg" })}>Sign in</Link>
      </div>
    );
  }
  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        setPwError(null);
        if (password.length < PASSWORD_MIN) return setPwError(PASSWORD_TOO_WEAK);
        start(async () => {
          const { error } = await authClient.resetPassword({ newPassword: password, token: token ?? "" });
          if (error) {
            if (error.code === "PASSWORD_TOO_SHORT") setPwError(PASSWORD_TOO_WEAK);
            else setError(authErrorMessage(error));
          } else setDone(true);
        });
      }}
    >
      <PasswordField label="New password" value={password} onChange={setPassword} meter autoComplete="new-password" error={pwError} />
      <FormError error={error} />
      <Submit pending={pending}>Update password</Submit>
    </form>
  );
}
