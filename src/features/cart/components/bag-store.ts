"use client";

import { useEffect, useSyncExternalStore } from "react";
import { openSheet } from "@/components/shared/sheet";
import { toast } from "@/components/shared/toast";
import { addToBag, getBag, setBagQty } from "../actions";
import { lineMax, type BagSnapshot, type CartActionResult, type CartLine } from "../types";

/**
 * The bag in the browser. Taps change it instantly; the server is told in the background,
 * one request at a time and in order, and its reply (the real bag) is applied once nothing
 * else is waiting. Quick repeated taps on +/− are combined into one request.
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

let queue: Promise<unknown> = Promise.resolve();
let inFlight = 0;
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const idle = () => inFlight === 0 && timers.size === 0;
/** Server time of the newest bag copy shown. Older copies (e.g. a slow page render) are ignored. */
let shownAt = 0;
function accept(snap: { lines?: CartLine[]; at?: number }) {
  if (!snap.lines || !snap.at || snap.at < shownAt || !idle()) return false;
  shownAt = snap.at;
  set({ lines: snap.lines });
  return true;
}

function send(job: () => Promise<CartActionResult>): Promise<CartActionResult> {
  inFlight++;
  set({ saving: true });
  const run = queue.then(job).catch((): CartActionResult => ({ ok: false, error: "We couldn't reach the shop. Please check your connection." }));
  queue = run;
  return run.then(async (res) => {
    inFlight--;
    if (!res.ok) toast(res.error, "error");
    if (res.at) shownAt = Math.max(shownAt, res.at - 1); // anything read before this save is out of date
    if (idle()) {
      // Nothing else waiting: show the bag exactly as the server has it.
      if (!accept(res) && !res.ok) accept(await getBag().catch(() => ({})));
    }
    set({ saving: !idle() });
    return res;
  });
}

const edit = (fn: (lines: CartLine[]) => CartLine[]) => set({ lines: fn(state.lines ?? []) });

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
      if (latest) void send(() => setBagQty(itemId, latest));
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
  void send(() => setBagQty(itemId, 0));
}

/** Add to bag: the bag slides open at once and fills in when the server confirms. */
export async function addItemsToBag(items: { variantId?: number; bundleId?: number; qty: number }[], name?: string) {
  openSheet("bag");
  set({ adding: { name: name ?? "your selection" } });
  const res = await send(() => addToBag(items));
  set({ adding: null });
  if (res.ok && res.message) toast(res.message);
  return res;
}

/** The bag for rendering: the browser copy once it exists, else the server's lines. */
export function useBag(server: BagSnapshot) {
  const s = useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
  // Take the server's copy on first load, and again when the page brings a newer one
  // (sign-in, reorder, a fresh page) as long as no tap is still being saved.
  useEffect(() => {
    accept(server);
  }, [server]);
  return { lines: s.lines ?? server.lines, adding: s.adding, saving: s.saving };
}
