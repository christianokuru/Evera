"use client";

import { Button } from "@/components/ui/button";
import { useAddToBag } from "@/features/cart/components/use-add-to-bag";

export function QuizAddAll({ items }: { items: { variantId: number; qty: number }[] }) {
  const { add, pending } = useAddToBag();
  if (!items.length) return null;
  return (
    <Button size="lg" disabled={pending} onClick={() => add(items)}>
      {pending ? "Adding…" : "Add my ritual to bag"}
    </Button>
  );
}
