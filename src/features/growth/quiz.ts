/** Skin quiz definition + recommendation rules. Client-safe (no secrets, no DB). */
import type { SkinType } from "@/lib/skin";

export const QUIZ = [
  {
    id: "skin",
    question: "By midday, how does your skin feel?",
    hint: "Think of an ordinary day, without makeup.",
    multi: false,
    options: [
      { value: "dry", label: "Tight, a little flaky" },
      { value: "oily", label: "Shiny all over" },
      { value: "combination", label: "Shiny T-zone, dry cheeks" },
      { value: "normal", label: "Comfortable, balanced" },
      { value: "sensitive", label: "Easily red, stings or itches" },
    ],
  },
  {
    id: "concerns",
    question: "What would you most like to change?",
    hint: "Choose up to two.",
    multi: true,
    max: 2,
    options: [
      { value: "dark-spots", label: "Dark spots & uneven tone" },
      { value: "acne", label: "Breakouts" },
      { value: "dullness", label: "Dullness" },
      { value: "dryness", label: "Dryness" },
      { value: "fine-lines", label: "Fine lines" },
      { value: "texture", label: "Rough texture & pores" },
    ],
  },
  {
    id: "sun",
    question: "How often do you wear sunscreen?",
    hint: "Honesty helps. Lagos sun is generous.",
    multi: false,
    options: [
      { value: "daily", label: "Every day" },
      { value: "sometimes", label: "Sometimes" },
      { value: "never", label: "Rarely or never" },
    ],
  },
  {
    id: "routine",
    question: "How much time do you give your routine?",
    hint: "We'll size your ritual to your life.",
    multi: false,
    options: [
      { value: "essential", label: "Two minutes. Keep it simple" },
      { value: "full", label: "I enjoy a full ritual" },
    ],
  },
] as const;

export type QuizAnswers = { skin: SkinType; concerns: string[]; sun: string; routine: "essential" | "full" };

type Candidate = { id: number; step: string; skinTypes: string[]; concernSlugs: string[]; featured: boolean; totalStock: number; rating: { avg: number } };

function score(p: Candidate, a: QuizAnswers) {
  let n = 0;
  if (p.skinTypes.length === 0 || p.skinTypes.includes(a.skin)) n += 3;
  else n -= 4;
  for (const c of a.concerns) if (p.concernSlugs.includes(c)) n += 4;
  if (p.featured) n += 1;
  n += p.rating.avg / 5;
  if (p.totalStock <= 0) n -= 10;
  return n;
}

/** Pick one product per ritual step (two treatments for a full ritual). Deterministic. */
export function recommend(products: Candidate[], a: QuizAnswers) {
  const best = (step: string, exclude: number[] = []) =>
    products
      .filter((p) => p.step === step && !exclude.includes(p.id))
      .map((p) => ({ p, n: score(p, a) }))
      .sort((x, y) => y.n - x.n || x.p.id - y.p.id)[0]?.p;
  const picks: number[] = [];
  const push = (p?: Candidate) => p && picks.push(p.id);
  push(best("cleanse"));
  const t1 = best("treat");
  push(t1);
  if (a.routine === "full") push(best("treat", t1 ? [t1.id] : []));
  push(best("moisturise"));
  push(best("protect"));
  return picks;
}
