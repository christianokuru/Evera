"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { SKIN_TYPE_LABEL, SKIN_TYPES } from "@/lib/skin";
import { submitReview } from "../actions";

export function ReviewForm({ productId, signedIn, slug }: { productId: number; signedIn: boolean; slug: string }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  if (!signedIn)
    return (
      <p className="text-[14px] text-taupe">
        Bought this?{" "}
        <Link href={`/sign-in?next=${encodeURIComponent(`/product/${slug}#reviews`)}`} className="text-espresso underline decoration-gold underline-offset-4">
          Sign in
        </Link>{" "}
        to write a review. Reviews are from verified buyers only.
      </p>
    );
  if (msg?.ok) return <p className="rounded-[20px] bg-cream p-5" role="status">{msg.text}</p>;
  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        Write a review
      </Button>
    );

  return (
    <form
      className="panel grid gap-5 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const r = await submitReview({
            productId,
            rating,
            skinType: String(f.get("skinType") ?? "") as (typeof SKIN_TYPES)[number],
            title: String(f.get("title") ?? ""),
            body: String(f.get("body") ?? ""),
          });
          setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
        });
      }}
    >
      <fieldset>
        <legend className="label">Your rating</legend>
        <div className="flex gap-1" role="radiogroup">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)} className="p-1">
              <Star className={cn("size-6", n <= rating ? "fill-gold text-gold" : "text-gold/50")} strokeWidth={1.2} />
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="rv-skin" className="label">
          Your skin type
        </label>
        <select id="rv-skin" name="skinType" required defaultValue="" className="field">
          <option value="" disabled>
            Choose one
          </option>
          {SKIN_TYPES.map((s) => (
            <option key={s} value={s}>
              {SKIN_TYPE_LABEL[s]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="rv-title" className="label">
          Headline (optional)
        </label>
        <input id="rv-title" name="title" maxLength={80} className="field" />
      </div>
      <div>
        <label htmlFor="rv-body" className="label">
          Your review
        </label>
        <textarea id="rv-body" name="body" required minLength={20} maxLength={1500} className="field" placeholder="How did your skin feel after a few weeks?" />
      </div>
      {msg && !msg.ok ? (
        <p role="alert" className="text-[14px] text-destructive">
          {msg.text}
        </p>
      ) : null}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Sending" : "Submit review"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
