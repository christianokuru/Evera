"use client";

import { useState, useTransition } from "react";
import { useConfirm } from "@/components/shared/confirm";
import { toast, toastResult } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { authClient } from "@/features/auth/client";
import { PasswordField } from "@/features/auth/components/password-field";
import { authErrorMessage } from "@/lib/auth-errors";
import { NG_STATES } from "@/lib/ng-states";
import { PASSWORD_MIN, PASSWORD_TOO_WEAK, PHONE_HINT } from "@/lib/validation";
import { addAddress, deleteAddress, deleteMyAccount, setDefaultAddress, setMarketingOptIn, updateProfile } from "../actions";

export function ProfileForm({ name, phone }: { name: string; phone: string }) {
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => toastResult(await updateProfile({ name: String(f.get("name")), phone: String(f.get("phone") ?? "") })));
      }}
    >
      <div>
        <label htmlFor="pf-name" className="label">
          Full name
        </label>
        <input id="pf-name" name="name" defaultValue={name} required className="field" autoComplete="name" />
      </div>
      <div>
        <label htmlFor="pf-phone" className="label">
          Phone
        </label>
        <input id="pf-phone" name="phone" defaultValue={phone} className="field" type="tel" autoComplete="tel" placeholder={PHONE_HINT} />
      </div>
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Saving" : "Save profile"}
      </Button>
    </form>
  );
}

export function MarketingToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <label className="flex items-start gap-4">
      <input
        type="checkbox"
        className="mt-1 size-5 accent-[var(--ev-espresso)]"
        checked={on}
        disabled={pending}
        data-testid="marketing-toggle"
        onChange={(e) => {
          const v = e.target.checked;
          setOn(v);
          start(async () => {
            const r = await setMarketingOptIn(v);
            if (!r.ok) setOn(!v);
            toastResult(r);
          });
        }}
      />
      <span>
        <span className="block">Launches, skin notes and private offers by email</span>
        <span className="text-[13px] text-taupe">No more than twice a month. Unsubscribe any time.</span>
      </span>
    </label>
  );
}

type Address = { id: number; label: string; recipient: string; phone: string; line1: string; city: string; state: string; isDefault: boolean; zoneName: string | null };

export function Addresses({ addresses, zones }: { addresses: Address[]; zones: { id: number; name: string }[] }) {
  const [adding, setAdding] = useState(!addresses.length);
  const [pending, start] = useTransition();
  const confirm = useConfirm();
  return (
    <div className="flex flex-col gap-5">
      {addresses.length ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="rounded-[24px] bg-cream p-5 text-[14px]">
              <p className="eyebrow">
                {a.label}
                {a.isDefault ? " · Default" : ""}
              </p>
              <p className="mt-2">
                {a.recipient} · {a.phone}
                <br />
                {a.line1}, {a.city}, {a.state}
              </p>
              {a.zoneName ? <p className="mt-1 text-taupe">{a.zoneName}</p> : null}
              <div className="mt-4 flex gap-4">
                {!a.isDefault ? (
                  <button type="button" className="text-[12px] tracking-[0.14em] uppercase hover:underline" disabled={pending} onClick={() => start(async () => toastResult(await setDefaultAddress(a.id)))}>
                    Make default
                  </button>
                ) : null}
                <button
                  type="button"
                  className="text-[12px] tracking-[0.14em] text-taupe uppercase hover:underline"
                  disabled={pending}
                  onClick={async () => {
                    if (await confirm({ title: "Remove this address?", confirmLabel: "Remove", destructive: true })) start(async () => toastResult(await deleteAddress(a.id)));
                  }}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {adding ? (
        <form
          className="panel grid gap-5 p-6 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            const get = (k: string) => String(f.get(k) ?? "");
            start(async () => {
              const r = await addAddress({
                label: get("label"),
                recipient: get("recipient"),
                phone: get("phone"),
                line1: get("line1"),
                city: get("city"),
                state: get("state") as (typeof NG_STATES)[number],
                zoneId: Number(get("zoneId")),
              });
              toastResult(r);
              if (r.ok) {
                form.reset();
                setAdding(false);
              }
            });
          }}
        >
          {[
            ["label", "Label", "Home, Office…", "off"],
            ["recipient", "Recipient", "", "name"],
            ["phone", "Phone", PHONE_HINT, "tel"],
            ["line1", "Street address", "", "street-address"],
            ["city", "City / area", "", "address-level2"],
          ].map(([k, l, ph, ac]) => (
            <div key={k} className={k === "line1" ? "sm:col-span-2" : ""}>
              <label htmlFor={`ad-${k}`} className="label">
                {l}
              </label>
              <input id={`ad-${k}`} name={k} required className="field" placeholder={ph} autoComplete={ac} defaultValue={k === "label" ? "Home" : ""} />
            </div>
          ))}
          <div>
            <label htmlFor="ad-state" className="label">
              State
            </label>
            <select id="ad-state" name="state" required className="field" defaultValue="Lagos">
              {NG_STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ad-zoneId" className="label">
              Delivery area
            </label>
            <select id="ad-zoneId" name="zoneId" required className="field" defaultValue="">
              <option value="" disabled>
                Choose your area
              </option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving" : "Save address"}
            </Button>
            {addresses.length ? (
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      ) : (
        <Button variant="outline" className="self-start" onClick={() => setAdding(true)}>
          Add an address
        </Button>
      )}
    </div>
  );
}

export function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="grid max-w-md gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setErr(null);
        if (next.length < PASSWORD_MIN) return setErr(PASSWORD_TOO_WEAK);
        start(async () => {
          const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true });
          if (error) setErr(error.code === "INVALID_PASSWORD" || error.code === "INVALID_EMAIL_OR_PASSWORD" ? "Your current password isn't right." : authErrorMessage(error));
          else {
            setCurrent("");
            setNext("");
            toast("Password updated. Other devices were signed out.");
          }
        });
      }}
    >
      <PasswordField label="Current password" value={current} onChange={setCurrent} name="current" />
      <PasswordField label="New password" value={next} onChange={setNext} meter autoComplete="new-password" name="new" error={err} />
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Updating" : "Update password"}
      </Button>
    </form>
  );
}

export function DeleteAccount() {
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confirm = useConfirm();
  return (
    <form
      className="grid max-w-md gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        const ok = await confirm({
          title: "Delete your account?",
          body: "Your profile, addresses, favourites and saved preferences are removed for good. Past orders are kept for our accounts.",
          confirmLabel: "Delete account",
          destructive: true,
        });
        if (!ok) return;
        start(async () => {
          const r = await deleteMyAccount(password);
          if (r.ok) {
            await authClient.signOut().catch(() => undefined);
            window.location.assign(new URL("/?deleted=1", window.location.origin).toString());
          } else setErr(r.error);
        });
      }}
    >
      <PasswordField label="Confirm with your password" value={password} onChange={setPassword} name="delete-password" error={err} />
      <Button type="submit" variant="destructive" disabled={pending || !password} className="justify-self-start">
        {pending ? "Deleting" : "Delete my account"}
      </Button>
    </form>
  );
}
