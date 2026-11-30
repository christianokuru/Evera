"use client";

import { useState, useTransition } from "react";
import { Copy, Share2 } from "lucide-react";
import { toast, toastResult } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { buyAgain, quickReorder } from "../actions";

export function BuyAgainButton({ number }: { number: string }) {
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => toastResult(await buyAgain(number)))}>
      {pending ? "Adding…" : "Buy again"}
    </Button>
  );
}

export function ReorderButton({ variantId, disabled }: { variantId: number; disabled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button size="sm" disabled={pending || disabled} onClick={() => start(async () => toastResult(await quickReorder(variantId)))}>
      {disabled ? "Sold out" : pending ? "Adding…" : "Reorder"}
    </Button>
  );
}

/** Copy, WhatsApp and native share for the referral link. */
export function ShareReferral({ code, url }: { code: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const text = `I love Evéra skincare. Use my code ${code} for ₦5,000 off your first order: ${url}`;
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="outline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            toast("Code copied");
          } catch {
            toast("Couldn't copy. Long-press the code to copy it.", "error");
          }
        }}
      >
        <Copy className="size-3.5" /> {copied ? "Copied" : "Copy code"}
      </Button>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full border border-espresso px-5 text-[11px] tracking-[0.2em] uppercase hover:bg-espresso hover:text-ivory">
        WhatsApp
      </a>
      <Button
        size="sm"
        variant="outline"
        onClick={async () => {
          if (navigator.share) await navigator.share({ title: "Evéra", text, url }).catch(() => undefined);
          else {
            await navigator.clipboard.writeText(text).catch(() => undefined);
            toast("Link copied");
          }
        }}
      >
        <Share2 className="size-3.5" /> Share
      </Button>
    </div>
  );
}
