"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { SkinType } from "@/lib/skin";
import { submitQuiz } from "../actions";
import { QUIZ } from "../quiz";

type Answers = { skin?: SkinType; concerns: string[]; sun?: string; routine?: string };

/** One question per screen, big type, pill answers. Email is optional at the end. */
export function QuizForm({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [a, setA] = useState<Answers>({ concerns: [] });
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const total = QUIZ.length + (signedIn ? 0 : 1);
  const q = QUIZ[step];

  const choose = (value: string) => {
    if (!q) return;
    if (q.id === "concerns") {
      setA((s) => {
        const has = s.concerns.includes(value);
        const next = has ? s.concerns.filter((c) => c !== value) : [...s.concerns, value].slice(-2);
        return { ...s, concerns: next };
      });
      return;
    }
    setA((s) => ({ ...s, [q.id]: value }));
    setTimeout(() => setStep((n) => n + 1), 220);
  };

  const finish = () => {
    setError(null);
    start(async () => {
      const r = await submitQuiz({
        skin: a.skin as SkinType,
        concerns: a.concerns as never,
        sun: a.sun as "daily",
        routine: a.routine as "full",
        email: email.trim(),
      });
      if (r.ok && r.redirect) router.push(r.redirect);
      else if (!r.ok) setError(r.error);
    });
  };

  const atEmail = step === QUIZ.length;
  const progress = Math.round(((step + (atEmail && signedIn ? 1 : 0)) / total) * 100);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-10 flex items-center gap-4">
        <button type="button" aria-label="Previous question" className={cn("grid size-10 place-items-center rounded-full hover:bg-mist", step === 0 && "invisible")} onClick={() => setStep((n) => Math.max(0, n - 1))}>
          <ArrowLeft className="size-4" strokeWidth={1.4} />
        </button>
        <div className="h-px flex-1 bg-line" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Quiz progress">
          <div className="h-px bg-espresso transition-[width] duration-500" style={{ width: `${progress}%` }} />
        </div>
        <span className="eyebrow w-12 text-right">
          {Math.min(step + 1, total)}/{total}
        </span>
      </div>

      {q ? (
        <fieldset key={q.id} className="reveal">
          <legend className="display-md">{q.question}</legend>
          <p className="lede mt-3">{q.hint}</p>
          <div className="mt-10 grid gap-3 sm:grid-cols-2">
            {q.options.map((o) => {
              const selected = q.id === "concerns" ? a.concerns.includes(o.value) : (a as Record<string, unknown>)[q.id] === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => choose(o.value)}
                  className={cn(
                    "flex min-h-16 items-center rounded-[22px] border px-6 py-4 text-left font-serif text-[22px] leading-tight transition-colors",
                    selected ? "border-espresso bg-espresso text-ivory" : "border-line bg-cream hover:border-espresso",
                  )}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
          {q.id === "concerns" ? (
            <Button className="mt-8" disabled={!a.concerns.length} onClick={() => setStep((n) => n + 1)}>
              Continue
            </Button>
          ) : null}
        </fieldset>
      ) : (
        <div className="reveal">
          <h2 className="display-md">{signedIn ? "Your ritual is ready." : <>Where shall we send <em>your ritual?</em></>}</h2>
          {!signedIn ? (
            <>
              <p className="lede mt-3">Optional. We&rsquo;ll email your results and 10% off your first order.</p>
              <label htmlFor="quiz-email" className="sr-only">
                Email
              </label>
              <input id="quiz-email" type="email" autoComplete="email" placeholder="Your email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} className="field mt-8 max-w-md" />
            </>
          ) : null}
          {error ? (
            <p role="alert" className="mt-4 text-[14px] text-destructive">
              {error}
            </p>
          ) : null}
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" disabled={pending || !a.skin || !a.concerns.length || !a.sun || !a.routine} onClick={finish} data-testid="quiz-finish">
              {pending ? "Building your ritual…" : "See my ritual"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
