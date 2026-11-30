import type { Metadata } from "next";
import { CategoryRow, ConcernRow } from "@/features/admin/components/admin-forms";
import { AdminHeader, FieldGuide } from "@/features/admin/components/ui";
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
        <FieldGuide
          items={[
            ["Name", "What customers see, e.g. Serums."],
            ["Slug", "The end of the page link, e.g. /category/serums. Filled in from the name."],
            ["Description", "One line shown at the top of the category page."],
            ["Number", "Display order. Lower numbers come first."],
          ]}
        />
        {categories.map((c) => (
          <CategoryRow key={c.id} cat={c} />
        ))}
        <CategoryRow cat={{ name: "", slug: "", description: "", sort: 0 }} />
      </section>
      <section className="flex flex-col gap-3">
        <AdminHeader title="Skin concerns" sub="“Shop by concern” pills, pages and the skin quiz." />
        <FieldGuide
          items={[
            ["Concern", "The skin worry, e.g. Dark spots."],
            ["Slug", "The end of the page link. Filled in from the name."],
            ["One line", "A short line shown on the concerns pages."],
            ["Number", "Display order. Lower numbers come first."],
          ]}
        />
        {concerns.map((c) => (
          <ConcernRow key={c.id} concern={{ id: c.id, name: c.name, slug: c.slug, blurb: c.blurb, imageUrl: c.imageUrl, sort: c.sort }} />
        ))}
        <ConcernRow concern={{ name: "", slug: "", blurb: "", imageUrl: null, sort: 0 }} />
      </section>
    </div>
  );
}
