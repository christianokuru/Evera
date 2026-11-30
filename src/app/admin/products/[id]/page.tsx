import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ImageManager, ProductForm, type ProductFormValue } from "@/features/admin/components/products-ui";
import { AdminHeader } from "@/features/admin/components/ui";
import { adminProduct, allCategories, allConcerns } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { isSkinType, type Step } from "@/lib/skin";

export const metadata: Metadata = { title: "Edit product" };
export const instant = false;

const blank: ProductFormValue = {
  name: "",
  slug: "",
  tagline: "",
  description: "",
  keyIngredients: "",
  ingredients: "",
  howToUse: "",
  skinTypes: [],
  step: "treat",
  categoryId: null,
  status: "draft",
  featured: false,
  daysSupply: 45,
  seoTitle: "",
  seoDescription: "",
  concernIds: [],
  variants: [{ name: "30 ml", sku: "EV-NEW-1", priceNaira: 0, compareAtNaira: null, stock: 0, active: true }],
};

export default async function EditProduct({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const [categories, concerns] = await Promise.all([allCategories(), allConcerns()]);
  if (id === "new") {
    return (
      <>
        <AdminHeader title="New product" sub="Save it as a draft first; add photos next, then make it active." />
        <ProductForm initial={blank} categories={categories} concerns={concerns} />
      </>
    );
  }
  if (!/^\d+$/.test(id)) notFound();
  const data = await adminProduct(Number(id));
  if (!data) notFound();
  const { product: p, variants, images, concernIds } = data;
  const initial: ProductFormValue = {
    id: p.id,
    name: p.name,
    slug: p.slug,
    tagline: p.tagline,
    description: p.description,
    keyIngredients: p.keyIngredients,
    ingredients: p.ingredients,
    howToUse: p.howToUse,
    skinTypes: (p.skinTypes ?? []).filter(isSkinType),
    step: p.step as Step,
    categoryId: p.categoryId,
    status: p.status as ProductFormValue["status"],
    featured: p.featured,
    daysSupply: p.daysSupply,
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
    concernIds,
    variants: variants.map((v) => ({ id: v.id, name: v.name, sku: v.sku, priceNaira: v.priceKobo / 100, compareAtNaira: v.compareAtKobo ? v.compareAtKobo / 100 : null, stock: v.stock, active: v.active })),
  };
  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title={p.name} sub={`/${p.slug}`} />
      <ImageManager productId={p.id} images={images.map((i) => ({ id: i.id, url: i.url, alt: i.alt }))} />
      <ProductForm initial={initial} categories={categories} concerns={concerns} />
    </div>
  );
}
