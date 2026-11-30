/** Shop sort options. Client-safe. */
export const SORTS = {
  featured: "Featured",
  bestsellers: "Bestsellers",
  new: "New in",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
  rating: "Top rated",
} as const;
export type Sort = keyof typeof SORTS;
