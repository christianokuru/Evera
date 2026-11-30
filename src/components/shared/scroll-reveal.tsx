"use client";

import AOS from "aos";
import "aos/dist/aos.css";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Calm scroll reveals (AOS) on public pages. Off when the visitor prefers reduced motion. */
export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let idle = 0;
    // Start once the page has loaded and React has finished hydrating, so AOS's classes never clash with it.
    // What's already on screen then stays put; everything below rises in as you scroll.
    const start = () => {
      const run = () => {
        AOS.init({ duration: 1000, easing: "ease-out-cubic", once: true, offset: 60, anchorPlacement: "top-bottom" });
        document.documentElement.classList.add("aos-on");
      };
      idle = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(run, { timeout: 1500 }) : Number(setTimeout(run, 300));
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, []);

  // New page: pick up its elements (streamed content is caught by AOS's own DOM watcher).
  useEffect(() => {
    if (!document.documentElement.classList.contains("aos-on")) return;
    const t = setTimeout(() => AOS.refreshHard(), 50);
    return () => clearTimeout(t);
  }, [pathname]);

  return null;
}
