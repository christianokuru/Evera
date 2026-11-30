"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff, Send } from "lucide-react";
import { toast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { explainPushError as explain, subscribeThisDevice } from "@/lib/push-client";

type State = "loading" | "unsupported" | "ios-home" | "off" | "on" | "no-key";

/** Turn on / test / turn off new-order alerts on this device, with the exact failure reason. */
export function PushCard({ vapidKey }: { vapidKey: string | null }) {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next: State;
      if (!vapidKey) next = "no-key";
      else if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) next = /iPhone|iPad/.test(navigator.userAgent) ? "ios-home" : "unsupported";
      else {
        const reg = await navigator.serviceWorker.getRegistration();
        next = (await reg?.pushManager.getSubscription()) ? "on" : "off";
      }
      if (!cancelled) setState(next);
    })().catch(() => !cancelled && setState("off"));
    return () => {
      cancelled = true;
    };
  }, [vapidKey]);

  const turnOn = () =>
    start(async () => {
      setError(null);
      try {
        const sub = await subscribeThisDevice(vapidKey!);
        const res = await fetch("/api/admin/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `Server refused (${res.status})`);
        setState("on");
        toast("Order alerts are on for this device");
      } catch (e) {
        setError(explain(e));
      }
    });

  const test = () =>
    start(async () => {
      setError(null);
      const res = await fetch("/api/admin/push", { method: "PUT" });
      const body = (await res.json().catch(() => ({}))) as { sent?: number; error?: string };
      if (res.ok) toast(`Test sent to ${body.sent} device${body.sent === 1 ? "" : "s"}`);
      else setError(explain(new Error(body.error ?? `Failed (${res.status})`)));
    });

  const turnOff = () =>
    start(async () => {
      setError(null);
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/admin/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("off");
      toast("Order alerts turned off on this device");
    });

  return (
    <section className="flex flex-col gap-3 rounded-[24px] bg-cream p-6" data-testid="push-card">
      <div className="flex items-center gap-2">
        {state === "on" ? <Bell className="size-5 text-gold" strokeWidth={1.4} /> : <BellOff className="size-5 text-taupe" strokeWidth={1.4} />}
        <h2 className="font-serif text-[22px]">Order alerts</h2>
        <span className="eyebrow ml-auto">{state === "on" ? "On here" : state === "loading" ? "" : "Off"}</span>
      </div>
      <p className="text-[14px] text-taupe">A notification on your phone or laptop the moment a paid order arrives.</p>
      {state === "no-key" ? (
        <p className="rounded-[14px] bg-mist p-3 text-[13px]">
          Add <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>, <code>VAPID_PRIVATE_KEY</code> and <code>VAPID_SUBJECT</code> to switch alerts on.
        </p>
      ) : null}
      {state === "unsupported" ? <p className="rounded-[14px] bg-mist p-3 text-[13px]">This browser doesn&rsquo;t support alerts. Use Chrome or Edge on a laptop, or Chrome on Android.</p> : null}
      {state === "ios-home" ? <p className="rounded-[14px] bg-mist p-3 text-[13px]">On iPhone: tap Share → Add to Home Screen, open the store from that icon, then turn alerts on here.</p> : null}
      <div className="flex flex-wrap gap-2">
        {state === "off" ? (
          <Button size="sm" onClick={turnOn} disabled={pending}>
            <Bell className="size-4" /> Turn on
          </Button>
        ) : null}
        {state === "on" ? (
          <>
            <Button size="sm" onClick={test} disabled={pending}>
              <Send className="size-4" /> Send test
            </Button>
            <Button size="sm" variant="outline" onClick={turnOff} disabled={pending}>
              Turn off
            </Button>
          </>
        ) : null}
      </div>
      {error ? (
        <p className="rounded-[14px] bg-blush p-3 text-[13px]" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
