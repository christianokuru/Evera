"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { NG_STATES } from "@/lib/ng-states";
import { PHONE_HINT } from "@/lib/validation";
import { placeOrder, quoteCheckout, saveCheckoutContact, type QuoteView } from "../actions";

type Zone = { id: number; name: string; areas: string; fee: string; etaText: string };
type Address = { id: number; label: string; recipient: string; phone: string; line1: string; city: string; state: string; zoneId: number | null; isDefault: boolean };

export function CheckoutForm({
  zones,
  addresses,
  defaults,
  signedIn,
  analytics,
}: {
  zones: Zone[];
  addresses: Address[];
  defaults: { email: string; name: string; phone: string };
  signedIn: boolean;
  analytics: { value: number; items: { item_id: string; item_name: string; item_variant?: string; price: number; quantity: number }[] };
}) {
  const initial = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [form, setForm] = useState({
    email: defaults.email,
    name: initial?.recipient ?? defaults.name,
    phone: initial?.phone ?? defaults.phone,
    zoneId: initial?.zoneId ? String(initial.zoneId) : "",
    addressLine: initial?.line1 ?? "",
    city: initial?.city ?? "",
    state: initial?.state ?? "",
    notes: "",
    giftNote: "",
    code: "",
    saveAddress: signedIn && !addresses.length,
  });
  const [codeApplied, setCodeApplied] = useState("");
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [placing, startPlacing] = useTransition();
  const [, startQuote] = useTransition();
  const [showGift, setShowGift] = useState(false);
  const qSeq = useRef(0);

  const set = (k: keyof typeof form, v: string | boolean) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  // The email only matters to the totals for once-per-email codes, so use it once typing
  // has paused and it looks complete (not on every keystroke, which queued many requests).
  const [quoteEmail, setQuoteEmail] = useState(defaults.email);
  useEffect(() => {
    const e = form.email.trim();
    if (e === quoteEmail || (e && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e))) return;
    const t = setTimeout(() => setQuoteEmail(e), 600);
    return () => clearTimeout(t);
  }, [form.email, quoteEmail]);

  // Live totals from the server whenever zone, code or email changes.
  useEffect(() => {
    const n = ++qSeq.current;
    startQuote(async () => {
      const q = await quoteCheckout({ zoneId: form.zoneId ? Number(form.zoneId) : null, code: codeApplied || null, email: quoteEmail || null });
      if (n === qSeq.current && !("error" in q)) setQuote(q);
    });
  }, [form.zoneId, codeApplied, quoteEmail]);

  // Keep anything typed before the page finished loading (slow phones): copy it into the form state.
  useEffect(() => {
    const typed = (k: string) => (document.getElementById(`co-${k}`) as HTMLInputElement | HTMLSelectElement | null)?.value ?? "";
    // One-off sync from the DOM after hydration (the state can't read the DOM while rendering).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm((f) => {
      const next = { ...f };
      for (const k of ["email", "phone", "name", "addressLine", "city", "notes", "zoneId", "state"] as const) {
        const v = typed(k);
        if (v && v !== String(f[k])) next[k] = v;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    track("begin_checkout", analytics);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickAddress = (id: string) => {
    const a = addresses.find((x) => String(x.id) === id);
    if (!a) return;
    setForm((f) => ({ ...f, name: a.recipient, phone: a.phone, addressLine: a.line1, city: a.city, state: a.state, zoneId: a.zoneId ? String(a.zoneId) : f.zoneId }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    startPlacing(async () => {
      const r = await placeOrder({
        email: form.email,
        phone: form.phone,
        name: form.name,
        zoneId: form.zoneId ? Number(form.zoneId) : (undefined as unknown as number),
        addressLine: form.addressLine,
        city: form.city,
        state: form.state as (typeof NG_STATES)[number],
        notes: form.notes || null,
        giftNote: form.giftNote || null,
        code: codeApplied || null,
        saveAddress: form.saveAddress,
      });
      if (r.ok) {
        window.location.assign(r.redirectUrl);
        return;
      }
      setErrors(r.fieldErrors ?? {});
      setFormError(r.error);
      const first = r.fieldErrors && Object.keys(r.fieldErrors)[0];
      if (first) document.getElementById(`co-${first}`)?.focus();
    });
  };

  const field = (k: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`co-${k}`} className="label">
        {label}
      </label>
      <input
        id={`co-${k}`}
        className="field"
        value={String(form[k])}
        aria-invalid={!!errors[k]}
        aria-describedby={errors[k] ? `co-${k}-err` : undefined}
        onChange={(e) => set(k, e.target.value)}
        {...props}
      />
      {errors[k] ? (
        <p id={`co-${k}-err`} className="mt-1.5 pl-5 text-[13px] text-destructive">
          {errors[k]}
        </p>
      ) : null}
    </div>
  );

  const zone = zones.find((z) => String(z.id) === form.zoneId);

  return (
    <form onSubmit={submit} noValidate className="grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-16">
      <div className="flex flex-col gap-10">
        <section aria-labelledby="co-contact" className="flex flex-col gap-5">
          <h2 id="co-contact" className="display-sm">
            1. Contact
          </h2>
          {field("email", "Email", {
            type: "email",
            autoComplete: "email",
            inputMode: "email",
            required: true,
            onBlur: (e) => e.target.value && saveCheckoutContact(e.target.value),
          })}
          {field("phone", "Phone (for the courier)", { type: "tel", autoComplete: "tel", inputMode: "tel", required: true, placeholder: PHONE_HINT })}
        </section>

        <section aria-labelledby="co-delivery" className="flex flex-col gap-5">
          <h2 id="co-delivery" className="display-sm">
            2. Delivery
          </h2>
          {addresses.length ? (
            <div>
              <label htmlFor="co-saved" className="label">
                Saved addresses
              </label>
              <select id="co-saved" className="field" defaultValue={initial ? String(initial.id) : ""} onChange={(e) => pickAddress(e.target.value)}>
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} · {a.line1}, {a.city}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {field("name", "Full name", { autoComplete: "name", required: true })}
          <div>
            <label htmlFor="co-zoneId" className="label">
              Delivery area
            </label>
            <select id="co-zoneId" className="field" value={form.zoneId} aria-invalid={!!errors.zoneId} onChange={(e) => set("zoneId", e.target.value)}>
              <option value="">Choose your area</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} · {z.fee}
                </option>
              ))}
            </select>
            {zone ? <p className="mt-1.5 pl-5 text-[13px] text-taupe">Arrives {zone.etaText}. Covers {zone.areas}.</p> : null}
            {errors.zoneId ? <p className="mt-1.5 pl-5 text-[13px] text-destructive">{errors.zoneId}</p> : null}
          </div>
          {field("addressLine", "Street address", { autoComplete: "street-address", required: true, placeholder: "House number, street, estate" })}
          <div className="grid gap-5 sm:grid-cols-2">
            {field("city", "City / area", { autoComplete: "address-level2", required: true })}
            <div>
              <label htmlFor="co-state" className="label">
                State
              </label>
              <select id="co-state" className="field" value={form.state} aria-invalid={!!errors.state} onChange={(e) => set("state", e.target.value)} autoComplete="address-level1">
                <option value="">Choose state</option>
                {NG_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {errors.state ? <p className="mt-1.5 pl-5 text-[13px] text-destructive">{errors.state}</p> : null}
            </div>
          </div>
          {field("notes", "Delivery notes (optional)", { maxLength: 300, placeholder: "Landmark, gate code, best time" })}
          {signedIn ? (
            <label className="flex items-center gap-3 text-[14px]">
              <input type="checkbox" className="size-4 accent-[var(--ev-espresso)]" checked={form.saveAddress} onChange={(e) => set("saveAddress", e.target.checked)} />
              Save this address to my account
            </label>
          ) : null}
          {showGift ? (
            <div>
              <label htmlFor="co-giftNote" className="label">
                Gift note (we&rsquo;ll handwrite it)
              </label>
              <textarea id="co-giftNote" className="field" maxLength={240} value={form.giftNote} onChange={(e) => set("giftNote", e.target.value)} />
            </div>
          ) : (
            <button type="button" className="self-start text-[13px] underline decoration-gold underline-offset-4" onClick={() => setShowGift(true)}>
              Sending a gift? Add a handwritten note
            </button>
          )}
        </section>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="panel p-6">
          <h2 className="display-sm">Summary</h2>
          <div className="mt-5 flex gap-2">
            <label htmlFor="co-code" className="sr-only">
              Discount or referral code
            </label>
            <input
              id="co-code"
              className="field h-11 flex-1 uppercase placeholder:normal-case"
              placeholder="Discount or referral code"
              value={form.code}
              maxLength={40}
              onChange={(e) => set("code", e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setCodeApplied(form.code.trim());
                }
              }}
            />
            <Button type="button" variant="outline" size="sm" className="h-11" onClick={() => setCodeApplied(form.code.trim())}>
              Apply
            </Button>
          </div>
          {codeApplied && quote?.discountError ? (
            <p className="mt-2 pl-5 text-[13px] text-destructive" role="alert">
              {quote.discountError}
            </p>
          ) : null}
          {codeApplied && quote?.discountLabel ? <p className="mt-2 pl-5 text-[13px] text-taupe">Applied: {quote.discountLabel}</p> : null}

          <dl className="mt-6 space-y-3 text-[15px]" aria-live="polite">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{quote?.subtotal ?? "…"}</dd>
            </div>
            {quote?.discount ? (
              <div className="flex justify-between text-sale">
                <dt>Discount</dt>
                <dd>{quote.discount}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt>Delivery</dt>
              <dd className={cn(!zone && "text-taupe")}>{quote?.delivery ?? "…"}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-4 font-serif text-[24px]">
              <dt>Total</dt>
              <dd data-testid="checkout-total">{quote?.total ?? "…"}</dd>
            </div>
          </dl>
          {quote?.freeDeliveryNote ? <p className="mt-3 text-[13px] text-taupe">{quote.freeDeliveryNote}</p> : null}

          {formError ? (
            <p role="alert" className="mt-5 rounded-[16px] bg-blush p-4 text-[14px]">
              {formError}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="mt-6 w-full" disabled={placing} data-testid="place-order">
            <Lock className="size-3.5" strokeWidth={1.5} />
            {placing ? "Securing your order…" : `Pay ${quote?.total ?? ""}`}
          </Button>
          <p className="mt-4 text-center text-[12px] text-taupe">You&rsquo;ll pay securely on Paystack by card, bank transfer or USSD. Stock is held for 60 minutes.</p>
        </div>
      </aside>
    </form>
  );
}
