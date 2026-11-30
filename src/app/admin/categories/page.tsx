import type { Metadata } from "next";
import { CategoryRow, ConcernRow } from "@/features/admin/components/admin-forms";
import { AdminHeader } from "@/features/admin/components/ui";
import { allCategories, allConcerns } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";

export const metadata: Metadata = { title: "Categories & concerns" };
export const instant = false;

export default async function CategoriesPage() {
  await requireAdmin();
  const [categories, concerns] = await Promise.all([allCategories(), allConcerns()]);
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3">
        <AdminHeader title="Categories" sub="Shown as filters in the shop and as category pages." />
        {categories.map((c) => (
          <CategoryRow key={c.id} cat={c} />
        ))}
        <CategoryRow cat={{ name: "", slug: "", description: "", sort: 0 }} />
      </section>
      <section className="flex flex-col gap-3">
        <AdminHeader title="Skin concerns" sub="“Shop by concern” pills, pages and the skin quiz." />
        {concerns.map((c) => (
          <ConcernRow key={c.id} concern={{ id: c.id, name: c.name, slug: c.slug, blurb: c.blurb, imageUrl: c.imageUrl, sort: c.sort }} />
        ))}
        <ConcernRow concern={{ name: "", slug: "", blurb: "", imageUrl: null, sort: 0 }} />
      </section>
    </div>
  );
}
