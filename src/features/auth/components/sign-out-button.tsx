"use client";

import { useTransition } from "react";
import { cn } from "cn";
import { authClient } from "../client";

/** One shared sign-out button (store account + admin sidebar). */
export function SignOutButton({ className }: { className?: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={cn("text-[12px] tracking-[0.16em] uppercase underline-offset-4 hover:underline disabled:opacity-50", className)}
      onClick={() =>
        start(async () => {
          await authClient.signOut();
          window.location.assign(new URL("/", window.location.origin).toString()); // full reload clears client state
        })
      }
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
