/** Brand + store facts. Client-safe. */
export const siteConfig = {
  name: "Evéra",
  /** ASCII name for places that dislike accents (emails, file names). */
  plainName: "Evera",
  tagline: "Your skin's quiet luxury",
  description:
    "Evéra is a luxury skincare house in Lagos, Nigeria. Gentle, effective serums, cleansers, moisturisers and sunscreen made for melanin-rich skin. Delivered across Nigeria.",
  url: (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  locale: "en_NG",
  timeZone: "Africa/Lagos",
  currency: "NGN",
  email: "hello@evera.ng",
  city: "Lagos",
  country: "NG",
  instagram: "https://instagram.com/evera.skin",
  keywords: [
    "luxury skincare Nigeria",
    "skincare for dark skin",
    "skincare for melanin-rich skin",
    "hyperpigmentation serum Nigeria",
    "vitamin C serum Lagos",
    "sunscreen for dark skin Nigeria",
    "buy skincare online Lagos",
  ],
} as const;

export const mediaUrl = (process.env.NEXT_PUBLIC_MEDIA_URL ?? "").replace(/\/$/, "");

/** Product image URLs must be our own static images or our media origin. */
export function isOwnImageUrl(url: string) {
  if (url.startsWith("/images/") || url.startsWith("/media/")) return !url.includes("..");
  return !!mediaUrl && url.startsWith(`${mediaUrl}/`);
}
