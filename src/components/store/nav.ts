/** Primary navigation (shared by header, mobile menu and footer). Client-safe. */
export const NAV = [
  { href: "/shop", label: "Shop all" },
  { href: "/concerns", label: "Shop by concern" },
  { href: "/rituals", label: "Rituals" },
  { href: "/quiz", label: "Skin quiz" },
  { href: "/journal", label: "Journal" },
] as const;

export const SEARCH_SUGGESTIONS = ["Vitamin C", "Dark spots", "Sunscreen", "Niacinamide", "Cleanser", "Body oil"] as const;
