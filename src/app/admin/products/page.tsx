import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Badge } from "@/components/store/bits";
import { ProductRowActions, StockInput } from "@/features/admin/components/products-ui";
import { AdminHeader, Empty } from "@/features/admin/components/ui";
import { adminProducts, allCategories } from "@/features/admin/repository";
import { requireAdmin } from "@/features/auth/session";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = { title: "Products" };
export const instant = false;

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

export default async function AdminProducts({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin();
  const sp = await searchParams;
  const f = { q: str(sp.q), status: str(sp.status), category: str(sp.category) };
  const [products, categories] = await Promise.all([adminProducts(f), allCategories()]);
  return (
    <div className="flex flex-col gap-5">
      <AdminHeader
        title="Products"
        sub={`${products.length} product${products.length === 1 ? "" : "s"}`}
        actions={
          <Link href="/admin/products/new" className="inline-flex h-11 items-center gap-2 rounded-full bg-espresso px-6 text-[11px] tracking-[0.2em] text-ivory uppercase">
            <Plus className="size-4" /> New product
          </Link>
        }
      />
      <form className="flex flex-wrap gap-3" role="search">
        <input name="q" defaultValue={f.q} placeholder="Search name or SKU" className="field h-11 min-w-0 flex-1 sm:max-w-xs" />
        <select name="status" defaultValue={f.status ?? ""} className="field h-11 w-auto">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <select name="category" defaultValue={f.category ?? ""} className="field h-11 w-auto">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button type="submit" className="h-11 rounded-full border border-espresso px-6 text-[11px] tracking-[0.2em] uppercase">
          Filter
        </button>
      </form>
      {products.length ? (
        <ul className="flex flex-col gap-3">
          {products.map((p) => (
            <li key={p.id} className="flex flex-col gap-4 rounded-[24px] bg-cream p-4 md:flex-row md:items-center" data-testid="admin-product-row">
              <Link href={`/admin/products/${p.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                <span className="relative size-16 shrink-0 overflow-hidden rounded-[14px] bg-mist">{p.image ? <Image src={p.image} alt="" fill sizes="64px" className="object-cover" /> : null}</span>
                <span className="min-w-0">
                  <span className="block truncate font-serif text-[20px] leading-tight">{p.name}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-taupe">
                    <Badge tone={p.status === "active" ? "dark" : "blush"}>{p.status}</Badge>
                    {p.category ?? "Uncategorised"}
                    {p.featured ? " · Featured" : ""}
                    {p.variants[0] ? ` · ${formatNaira(p.variants[0].priceKobo)}` : ""}
                  </span>
                </span>
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                {p.variants
                  .filter((v) => v.active)
                  .map((v) => (
                    <StockInput key={v.id} variantId={v.id} stock={v.stock} label={v.name} />
                  ))}
              </div>
              <ProductRowActions id={p.id} status={p.status} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No products match.</Empty>
      )}
    </div>
  );
}
