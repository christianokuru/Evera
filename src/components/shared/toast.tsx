"use client";

import { useEffect, useState } from "react";

type Toast = { id: number; message: string; tone: "default" | "error" };
let listeners: ((t: Toast[]) => void)[] = [];
let toasts: Toast[] = [];
let seq = 0;

function emit() {
  for (const l of listeners) l(toasts);
}

/** Show a short message at the bottom of the screen. */
export function toast(message: string, tone: Toast["tone"] = "default") {
  const t = { id: ++seq, message, tone };
  toasts = [...toasts.slice(-2), t];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    emit();
  }, 3800);
}

/** Toast for a server action result: `{ ok, message }` or `{ ok: false, error }`. */
export function toastResult(r: { ok: true; message?: string } | { ok: false; error: string }, fallback?: string) {
  if (r.ok) {
    if (r.message ?? fallback) toast((r.message ?? fallback)!);
  } else toast(r.error, "error");
}

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    listeners.push(setItems);
    return () => {
      listeners = listeners.filter((l) => l !== setItems);
    };
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--safe-bottom)+5.5rem)] z-[70] flex flex-col items-center gap-2 px-4 md:bottom-8">
      {items.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={`animate-in fade-in slide-in-from-bottom-2 pointer-events-auto max-w-md rounded-full px-6 py-3 text-center text-[14px] shadow-[var(--shadow-lift)] ${
            t.tone === "error" ? "bg-[#5c2a22] text-ivory" : "bg-espresso text-ivory"
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
