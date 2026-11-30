import type { Metadata } from "next";
import { BundleEditor } from "@/features/admin/components/admin-forms";
import { AdminHeader, FieldGuide } from "@/features/admin/components/ui";
import { allBundles, allVariantsForPicker } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = { title: "Rituals" };
export const instant = false;

export default async function RitualsAdmin() {
  await requireAdmin();
  const [bundles, variants] = await Promise.all([allBundles(), allVariantsForPicker()]);
  const opts = variants.filter((v) => v.active).map((v) => ({ id: v.id, label: `${v.product} · ${v.name} · ${formatNaira(v.priceKobo)}${v.status !== "active" ? " (hidden)" : ""}`, priceKobo: v.priceKobo }));
  return (
    <div className="flex flex-col gap-5">
      <AdminHeader title="Rituals" sub="Sets of products sold together below their combined price." />
      <FieldGuide
        items={[
          ["Ritual name", "What customers see, e.g. The Glow Ritual."],
          ["Slug", "The end of the page link, e.g. /rituals/glow. Filled in from the name."],
          ["One-line promise", "A short line on the ritual card."],
          ["Add item", "Pick each product size in the set, and how many."],
          ["Ritual price", "What the set costs. Keep it below the products total."],
          ["Active", "Untick to hide the set from the store."],
        ]}
      />
      {bundles.map((b) => (
        <BundleEditor
          key={b.id}
          variants={opts}
          initial={{ id: b.id, name: b.name, slug: b.slug, tagline: b.tagline, description: b.description, imageUrl: b.imageUrl, priceNaira: b.priceKobo / 100, active: b.active, items: b.items.map((i) => ({ variantId: i.variantId, qty: i.qty })) }}
        />
      ))}
      <h2 className="mt-6 font-serif text-[24px]">New ritual</h2>
      <BundleEditor variants={opts} initial={{ name: "", slug: "", tagline: "", description: "", imageUrl: null, priceNaira: 0, active: true, items: [] }} />
    </div>
  );
}
