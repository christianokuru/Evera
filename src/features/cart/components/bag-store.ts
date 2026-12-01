"use client";

import { useEffect, useSyncExternalStore } from "react";
import { openSheet } from "@/components/shared/sheet";
import { toast } from "@/components/shared/toast";
import { lineMax, type CartActionResult, type CartLine } from "../types";

/**
 * The bag in the browser. Taps change it instantly; the server (/api/bag) is told in the
 * background, one request at a time and in order, and its reply (the real bag) is shown once
 * nothing else is waiting. Quick repeated taps on +/− are combined into one request.
 *
 * Freshness never depends on clocks: every local change bumps `version`, and a bag fetched
 * from the server is only shown if no change was made while it was on its way.
 */

export type Adding = { name: string };
type State = { lines: CartLine[] | null; adding: Adding | null; saving: boolean };

let state: State = { lines: null, adding: null, saving: false };
const subscribers = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  subscribers.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subscribers.add(f);
  return () => void subscribers.delete(f);
};
const SERVER_STATE: State = { lines: null, adding: null, saving: false };

let version = 0;
let queue: Promise<unknown> = Promise.resolve();
let inFlight = 0;
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const idle = () => inFlight === 0 && timers.size === 0;

async function call(init?: RequestInit): Promise<CartActionResult> {
  try {
    const res = await fetch("/api/bag", { cache: "no-store", ...init });
    return (await res.json()) as CartActionResult;
  } catch {
    return { ok: false, error: "We couldn't reach the shop. Please check your connection." };
  }
}
const post = (body: unknown) => call({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Fetch the bag and show it, unless the customer changed something meanwhile. */
export async function refreshBag() {
  if (!idle() || state.lines === null) return;
  const v = version;
  const res = await call();
  if (res.lines && v === version && idle()) set({ lines: res.lines });
}

function send(body: unknown): Promise<CartActionResult> {
  inFlight++;
  set({ saving: true });
  const run = queue.then(() => post(body));
  queue = run;
  return run.then(async (res) => {
    inFlight--;
    if (!res.ok) toast(res.error, "error");
    if (idle()) {
      // Nothing else waiting: show the bag exactly as the server has it.
      if (res.lines) set({ lines: res.lines });
      else if (!res.ok) await refreshBag();
    }
    set({ saving: !idle() });
    return res;
  });
}

const edit = (fn: (lines: CartLine[]) => CartLine[]) => {
  version++;
  set({ lines: fn(state.lines ?? []) });
};

/** Change a line's quantity now; save it shortly after the last tap. */
export function changeQty(itemId: number, qty: number) {
  const line = state.lines?.find((l) => l.itemId === itemId);
  if (!line) return;
  const next = Math.max(1, Math.min(qty, lineMax(line)));
  if (next === line.qty) return;
  edit((ls) => ls.map((l) => (l.itemId === itemId ? { ...l, qty: next, available: l.sellable && l.stock >= next } : l)));
  clearTimeout(timers.get(itemId));
  set({ saving: true });
  timers.set(
    itemId,
    setTimeout(() => {
      timers.delete(itemId);
      const latest = state.lines?.find((l) => l.itemId === itemId)?.qty;
      if (latest) void send({ op: "set", itemId, qty: latest });
      else set({ saving: !idle() });
    }, 350),
  );
}

/** Remove a line now; save straight away. */
export function removeLine(itemId: number) {
  clearTimeout(timers.get(itemId));
  timers.delete(itemId);
  const line = state.lines?.find((l) => l.itemId === itemId);
  edit((ls) => ls.filter((l) => l.itemId !== itemId));
  if (line) toast(`${line.name} removed`);
  void send({ op: "set", itemId, qty: 0 });
}

/** Add to bag: the bag slides open at once and fills in when the server confirms. */
export async function addItemsToBag(items: { variantId?: number; bundleId?: number; qty: number }[], name?: string) {
  version++;
  openSheet("bag");
  set({ adding: { name: name ?? "your selection" } });
  const res = await send({ op: "add", items });
  set({ adding: null });
  if (res.ok && res.message) toast(res.message);
  return res;
}

/** After a paid order: the bag is empty (the header may have been drawn a moment before it was cleared). */
export function markBagEmpty() {
  version++;
  set({ lines: [], adding: null });
}

/** The bag for rendering: the browser copy once it exists, else the server's lines. */
export function useBag(serverLines: CartLine[]) {
  const s = useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
  useEffect(() => {
    // First load: take the page's copy. Later copies may be out of date by the time
    // they arrive, so ask the server instead.
    if (state.lines === null) set({ lines: serverLines });
    else void refreshBag();
  }, [serverLines]);
  return { lines: s.lines ?? serverLines, adding: s.adding, saving: s.saving };
}
