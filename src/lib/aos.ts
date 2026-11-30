/**
 * Scroll-reveal attributes (AOS). `i` staggers items in a row by 100ms (capped at 300ms).
 * Content stays visible without JavaScript or with reduced motion (see globals.css).
 */
export function aos(i = 0, kind: "fade-up" | "fade" = "fade-up") {
  const delay = Math.min(Math.max(i, 0), 3) * 100;
  return delay ? { "data-aos": kind, "data-aos-delay": String(delay) } : { "data-aos": kind };
}
