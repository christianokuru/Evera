"use client";

import { useId, useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/validation";
import { cn } from "cn";

export const inputClass = "field";

function score(pw: string) {
  const checks = [
    { ok: pw.length >= PASSWORD_MIN, label: `At least ${PASSWORD_MIN} characters` },
    { ok: /[a-z]/.test(pw) && /[A-Z]/.test(pw), label: "Upper and lower case" },
    { ok: /\d/.test(pw), label: "A number" },
    { ok: /[^A-Za-z0-9]/.test(pw) || pw.length >= 14, label: "A symbol (or 14+ characters)" },
  ];
  return { checks, score: pw.length ? checks.filter((c) => c.ok).length : 0 };
}

const LABELS = ["", "Weak", "Fair", "Good", "Strong"];

export function PasswordField({
  label = "Password",
  value,
  onChange,
  error,
  meter = false,
  autoComplete = "current-password",
  name = "password",
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  meter?: boolean;
  autoComplete?: string;
  name?: string;
}) {
  const id = useId();
  const [show, setShow] = useState(false);
  const s = score(value);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label mb-0">{label}</label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          maxLength={PASSWORD_MAX}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className={cn(inputClass, "pr-12")}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="absolute top-0.5 right-1 inline-flex size-11 items-center justify-center rounded-full text-taupe hover:text-espresso"
        >
          {show ? <EyeOff className="size-[18px]" strokeWidth={1.4} /> : <Eye className="size-[18px]" strokeWidth={1.4} />}
        </button>
      </div>
      {meter ? (
        <div className="mt-1" aria-live="polite">
          <div className="flex gap-1.5" aria-hidden>
            {[1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className={cn(
                  "h-1 flex-1 rounded-full",
                  i <= s.score ? (s.score <= 1 ? "bg-destructive" : s.score === 2 ? "bg-gold" : "bg-espresso") : "bg-line",
                )}
              />
            ))}
          </div>
          {value ? <p className="mt-1.5 text-[12px] tracking-wide">{LABELS[s.score]}</p> : null}
          <ul className="mt-1.5 grid gap-0.5 text-[12px] text-taupe sm:grid-cols-2">
            {s.checks.map((c) => (
              <li key={c.label} className={cn("flex items-center gap-1", c.ok && "text-espresso")}>
                {c.ok ? <Check className="size-3.5" /> : <X className="size-3.5" />} {c.label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {error ? <p id={`${id}-err`} className="pl-5 text-[13px] text-destructive" role="alert">{error}</p> : null}
    </div>
  );
}
