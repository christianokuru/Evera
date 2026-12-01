"use client";

import { useEffect } from "react";
import { markBagEmpty } from "./bag-store";

/** Rendered on the thank-you page once payment is confirmed: shows the bag as empty straight away. */
export function BagCleared() {
  useEffect(() => markBagEmpty(), []);
  return null;
}
