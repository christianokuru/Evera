"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { cn } from "cn";
import { toastResult } from "@/components/shared/toast";
import { toggleFavourite } from "../actions";

export function FavouriteButton({ productId, initial, signedIn, className }: { productId: number; initial: boolean; signedIn: boolean; className?: string }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const cls = cn("grid size-11 shrink-0 place-items-center rounded-full border border-line bg-cream transition-colors hover:border-espresso", className);
  if (!signedIn)
    return (
      <Link href="/sign-in?next=/account/favourites" className={cls} aria-label="Sign in to save to favourites">
        <Heart className="size-[18px]" strokeWidth={1.4} />
      </Link>
    );
  return (
    <button
      type="button"
      className={cls}
      aria-pressed={on}
      aria-label={on ? "Remove from favourites" : "Save to favourites"}
      disabled={pending}
      onClick={() =>
        start(async () => {
          setOn((v) => !v);
          const r = await toggleFavourite(productId);
          if (r.ok) setOn(!!r.on);
          else setOn(initial);
          toastResult(r);
        })
      }
    >
      <Heart className={cn("size-[18px]", on && "fill-espresso")} strokeWidth={1.4} />
    </button>
  );
}
