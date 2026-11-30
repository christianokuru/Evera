"use client";

import { useState, useTransition } from "react";
import { cn } from "cn";
import { toast } from "@/components/shared/toast";
import { subscribe } from "../actions";

export function NewsletterForm({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const dark = tone === "dark";
  if (done) return <p className={cn("text-[15px]", dark ? "text-ivory" : "text-espresso", className)} role="status">{done}</p>;
  return (
    <form
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const email = String(new FormData(e.currentTarget).get("email") ?? "");
        start(async () => {
          const r = await subscribe(email);
          if (r.ok) setDone(r.message);
          else toast(r.error, "error");
        });
      }}
    >
      <label htmlFor={`nl-${tone}`} className="sr-only">
        Email address
      </label>
      <input
        id={`nl-${tone}`}
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="Your email address"
        className={cn(
          "h-12 w-full rounded-full border pr-32 pl-5 text-[15px] focus:outline-none",
          dark ? "border-ivory/25 bg-transparent text-ivory placeholder:text-ivory/50 focus:border-ivory" : "border-line bg-cream placeholder:text-taupe focus:border-espresso",
        )}
      />
      <button
        type="submit"
        disabled={pending}
        className={cn(
          "absolute top-1 right-1 h-10 rounded-full px-5 text-[11px] tracking-[0.2em] uppercase transition-colors disabled:opacity-60",
          dark ? "bg-ivory text-espresso hover:bg-blush" : "bg-espresso text-ivory hover:bg-[#3d342f]",
        )}
      >
        {pending ? "Joining" : "Join"}
      </button>
    </form>
  );
}
