"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const KEY = "ev_consent";
const EVT = "ev:consent-change";
type Choice = "accepted" | "declined" | null;

function read(): Choice {
  try {
    const v = localStorage.getItem(KEY);
    return v === "accepted" || v === "declined" ? v : null;
  } catch {
    return null;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Only well-formed IDs are ever inlined into scripts. */
const GA = /^G-[A-Z0-9]{4,12}$/.test(process.env.NEXT_PUBLIC_GA_ID ?? "") ? process.env.NEXT_PUBLIC_GA_ID! : null;
const CLARITY = /^[a-z0-9]{6,14}$/.test(process.env.NEXT_PUBLIC_CLARITY_ID ?? "") ? process.env.NEXT_PUBLIC_CLARITY_ID! : null;
const PIXEL = /^\d{8,20}$/.test(process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "") ? process.env.NEXT_PUBLIC_META_PIXEL_ID! : null;
/** Cloudflare Web Analytics is cookie-free, so it loads without consent. */
const CF_BEACON = /^[a-f0-9]{32}$/.test(process.env.NEXT_PUBLIC_CF_BEACON_TOKEN ?? "") ? process.env.NEXT_PUBLIC_CF_BEACON_TOKEN! : null;

export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event("ev:cookie-settings"))}>
      Cookie settings
    </button>
  );
}

export function ConsentAndAnalytics() {
  // "unset" on the server so nothing renders until the client knows the stored choice.
  const choice = useSyncExternalStore<Choice | "unset">(subscribe, read, () => "unset");
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    const reopen = () => setReopened(true);
    window.addEventListener("ev:cookie-settings", reopen);
    return () => window.removeEventListener("ev:cookie-settings", reopen);
  }, []);

  const open = choice === null || reopened;

  function decide(c: "accepted" | "declined") {
    const wasAccepted = choice === "accepted";
    try {
      localStorage.setItem(KEY, c);
    } catch {}
    setReopened(false);
    window.dispatchEvent(new Event(EVT));
    if (wasAccepted && c === "declined") window.location.reload(); // unload analytics
  }

  return (
    <>
      {CF_BEACON ? (
        <Script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon={JSON.stringify({ token: CF_BEACON })} strategy="afterInteractive" />
      ) : null}
      {choice === "accepted" && GA ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA}');`}
          </Script>
        </>
      ) : null}
      {choice === "accepted" && CLARITY ? (
        <Script id="clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY}");`}
        </Script>
      ) : null}
      {choice === "accepted" && PIXEL ? (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PIXEL}');fbq('track','PageView');`}
        </Script>
      ) : null}

      {open ? (
        <div
          role="dialog"
          aria-label="Cookie consent"
          data-testid="consent-banner"
          className="panel fixed inset-x-3 bottom-[calc(var(--safe-bottom)+12px+var(--bottom-bar,0px))] z-[60] mx-auto max-w-md p-6 md:inset-x-auto md:left-6 consent-banner"
        >
          <p className="eyebrow">A small note</p>
          <p className="mt-2 font-serif text-[22px] leading-tight">We use cookies to understand what you love.</p>
          <p className="mt-2 text-[14px] text-taupe">
            Analytics only, never ads without your say. Your bag and sign-in work either way.{" "}
            <Link href="/privacy" className="underline decoration-gold underline-offset-4">
              Privacy
            </Link>
          </p>
          <div className="mt-5 flex gap-3">
            <Button className="flex-1" onClick={() => decide("accepted")}>
              Accept
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => decide("declined")}>
              Decline
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
