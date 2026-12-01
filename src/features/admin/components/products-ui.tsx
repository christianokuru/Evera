"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Copy, GripVertical, Loader2, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "@/components/shared/toast";
import { duplicateProduct, removeImage, reorderImages, saveProduct, setProductStatus, setVariantStock, updateImageAlt, type AdminResult } from "../actions";
import { useConfirm } from "@/components/shared/confirm";
import { SKIN_TYPE_LABEL, SKIN_TYPES, STEP_LABEL, STEPS, type SkinType, type Step } from "@/lib/skin";
import { cn } from "cn";
import { FieldGuide, Hint } from "./ui";

const input = "field h-11";
const area = "field";
const lbl = "label mb-0";
const box = "size-5 accent-[var(--ev-espresso)]";

export function done(res: AdminResult) {
  if (res.ok) toast(res.message ?? "Saved");
  else toast(res.error, "error");
  return res.ok;
}

/** Inline per-variant stock edit (saves on blur / Enter). */
export function StockInput({ variantId, stock, label }: { variantId: number; stock: number; label: string }) {
  const [value, setValue] = useState(String(stock));
  const [saved, setSaved] = useState(stock);
  const [pending, start] = useTransition();
  const commit = () => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0) {
      setValue(String(saved));
      return toast("Stock must be a whole number, 0 or more", "error");
    }
    if (n === saved) return;
    start(async () => {
      if (done(await setVariantStock(variantId, n))) setSaved(n);
      else setValue(String(saved));
    });
  };
  return (
    <label className="inline-flex items-center gap-1.5 rounded-full bg-mist py-1 pr-1 pl-3 text-[12px]">
      <span className="whitespace-nowrap">{label}</span>
      <input
        type="number"
        min={0}
        inputMode="numeric"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), commit())}
        aria-label={`Stock for ${label}`}
        data-testid="stock-input"
        className={cn("h-8 w-16 rounded-full border bg-cream px-2 text-center", Number(value) === 0 ? "border-destructive text-destructive" : "border-line", pending && "opacity-50")}
      />
    </label>
  );
}

export function ProductRowActions({ id, status }: { id: number; status: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const confirm = useConfirm();
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await duplicateProduct(id);
            if (done(res) && res.ok && res.id) router.push(`/admin/products/${res.id}`);
          })
        }
        className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-[12px] hover:bg-mist"
        data-testid="duplicate-product"
      >
        <Copy className="size-3.5" /> Duplicate
      </button>
      {status !== "archived" ? (
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            if (await confirm({ title: "Archive this product?", body: "It disappears from the store. Past orders keep it.", confirmLabel: "Archive", destructive: true }))
              start(async () => void done(await setProductStatus(id, "archived")));
          }}
          className="inline-flex h-9 items-center rounded-full px-3 text-[12px] text-taupe hover:bg-mist"
        >
          Archive
        </button>
      ) : (
        <button type="button" disabled={pending} onClick={() => start(async () => void done(await setProductStatus(id, "draft")))} className="inline-flex h-9 items-center rounded-full px-3 text-[12px] hover:bg-mist">
          Restore
        </button>
      )}
    </div>
  );
}

type Variant = { id?: number; name: string; sku: string; priceNaira: number; compareAtNaira: number | null; stock: number; active: boolean };
export type ProductFormValue = {
  id?: number;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  keyIngredients: string;
  ingredients: string;
  howToUse: string;
  skinTypes: SkinType[];
  step: Step;
  categoryId: number | null;
  status: "draft" | "active" | "archived";
  featured: boolean;
  daysSupply: number;
  seoTitle: string;
  seoDescription: string;
  concernIds: number[];
  variants: Variant[];
};

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
/** Suggested SKU for a size, from the product's slug (EV-GLOW-TONIC-1). */
const autoSku = (slug: string, i: number) => `EV-${slug.toUpperCase().slice(0, 30).replace(/-+$/, "") || "NEW"}-${i + 1}`;

export function ProductForm({ initial, categories, concerns }: { initial: ProductFormValue; categories: { id: number; name: string }[]; concerns: { id: number; name: string }[] }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = <K extends keyof ProductFormValue>(k: K, val: ProductFormValue[K]) => setV((x) => ({ ...x, [k]: val }));
  const setVar = (i: number, patch: Partial<Variant>) => setV((x) => ({ ...x, variants: x.variants.map((vr, j) => (j === i ? { ...vr, ...patch } : vr)) }));

  return (
    <form
      className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]"
      data-testid="product-form"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const res = await saveProduct({ ...v, seoTitle: v.seoTitle || null, seoDescription: v.seoDescription || null });
          if (res.ok) {
            toast(res.message ?? "Saved");
            if (!v.id && res.id) router.push(`/admin/products/${res.id}`);
          } else setError(res.error);
        });
      }}
    >
      <div className="flex min-w-0 flex-col gap-6">
        <section className="flex flex-col gap-4 rounded-[24px] bg-cream p-5 md:p-6">
          <label className="flex flex-col gap-1.5"><span className={lbl}>Name</span>
            <input
              className={input}
              value={v.name}
              onChange={(e) =>
                setV((x) => {
                  if (x.id) return { ...x, name: e.target.value };
                  // New product: link and SKUs follow the name until edited by hand.
                  const slug = slugify(e.target.value);
                  return { ...x, name: e.target.value, slug, variants: x.variants.map((vr, i) => (!vr.id && vr.sku === autoSku(x.slug, i) ? { ...vr, sku: autoSku(slug, i) } : vr)) };
                })
              }
              required
              name="name"
            />
          </label>
          <div className="flex flex-col gap-1.5"><label className="flex flex-col gap-1.5"><span className={lbl}>URL slug</span>
            <input className={input} value={v.slug} onChange={(e) => set("slug", e.target.value)} required name="slug" /></label>
            <Hint>The end of the product link: evera…/product/<b className="font-medium">{v.slug || "your-slug"}</b>. Lowercase words with dashes. Changing it later breaks old shared links.</Hint>
          </div>
          <div className="flex flex-col gap-1.5"><label className="flex flex-col gap-1.5"><span className={lbl}>Tagline (one line on cards)</span>
            <input className={input} value={v.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={160} /></label>
            <Hint>A short line under the name on product cards, e.g. &ldquo;Brightens dark spots in 4 weeks&rdquo;.</Hint>
          </div>
          <div className="flex flex-col gap-1.5"><label className="flex flex-col gap-1.5"><span className={lbl}>Description</span>
            <textarea className={area} value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={3000} /></label>
            <Hint>What it does and who it&rsquo;s for. Shown on the product page.</Hint>
          </div>
          <div className="flex flex-col gap-1.5"><label className="flex flex-col gap-1.5"><span className={lbl}>Key ingredients (comma separated)</span>
            <input className={input} value={v.keyIngredients} onChange={(e) => set("keyIngredients", e.target.value)} maxLength={300} placeholder="15% vitamin C, ferulic acid, vitamin E" /></label>
            <Hint>The 2–4 stars of the formula. Shown as highlights on the product page.</Hint>
          </div>
          <label className="flex flex-col gap-1.5"><span className={lbl}>How to use</span>
            <textarea className={area} value={v.howToUse} onChange={(e) => set("howToUse", e.target.value)} maxLength={1000} />
          </label>
          <div className="flex flex-col gap-1.5"><label className="flex flex-col gap-1.5"><span className={lbl}>Full ingredients (INCI)</span>
            <textarea className={area} value={v.ingredients} onChange={(e) => set("ingredients", e.target.value)} maxLength={3000} /></label>
            <Hint>The full list exactly as printed on the pack (Aqua, Glycerin, …).</Hint>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-[24px] bg-cream p-5 md:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-[22px]">Sizes & prices</h2>
            <button type="button" onClick={() => setV((x) => ({ ...x, variants: [...x.variants, { name: "", sku: autoSku(x.slug, x.variants.length), priceNaira: 0, compareAtNaira: null, stock: 0, active: true }] }))} className="inline-flex h-9 items-center gap-1 rounded-full bg-mist px-4 text-[13px]">
              <Plus className="size-4" /> Add size
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[14px]">
              <thead className="text-left text-[11px] tracking-[0.14em] text-taupe uppercase"><tr><th className="p-1">Size</th><th className="p-1">SKU</th><th className="p-1">Price ₦</th><th className="p-1">Was ₦</th><th className="p-1">Stock</th><th className="p-1">On</th><th /></tr></thead>
              <tbody>
                {v.variants.map((vr, i) => (
                  <tr key={vr.id ?? `new-${i}`}>
                    <td className="p-1"><input className={input} value={vr.name} onChange={(e) => setVar(i, { name: e.target.value })} required aria-label="Size name" /></td>
                    <td className="p-1"><input className={input} value={vr.sku} onChange={(e) => setVar(i, { sku: e.target.value.toUpperCase() })} required aria-label="SKU" /></td>
                    <td className="p-1"><input className={input} type="number" min={1} step={1} value={vr.priceNaira || ""} onChange={(e) => setVar(i, { priceNaira: Number(e.target.value) })} required aria-label="Price" /></td>
                    <td className="p-1"><input className={input} type="number" min={0} step={1} value={vr.compareAtNaira ?? ""} onChange={(e) => setVar(i, { compareAtNaira: e.target.value ? Number(e.target.value) : null })} aria-label="Was price" /></td>
                    <td className="p-1"><input className={input} type="number" min={0} value={vr.stock} onChange={(e) => setVar(i, { stock: Number(e.target.value) })} aria-label="Stock" /></td>
                    <td className="p-1 text-center"><input type="checkbox" checked={vr.active} onChange={(e) => setVar(i, { active: e.target.checked })} aria-label="Active" className={box} /></td>
                    <td className="p-1">
                      {v.variants.length > 1 ? (
                        <button type="button" onClick={() => setV((x) => ({ ...x, variants: x.variants.filter((_, j) => j !== i) }))} aria-label="Remove size" className="inline-flex size-9 items-center justify-center rounded-full hover:bg-mist"><Trash2 className="size-4" /></button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <FieldGuide
            items={[
              ["Size", "What the customer picks, e.g. 30 ml or 50 ml."],
              ["SKU", "Your own stock code for this size. Filled in for you; customers never see it. Must be unique."],
              ["Price ₦", "What the customer pays."],
              ["Was ₦", "Optional old price. Shows crossed out to signal a sale. Leave empty if not on sale."],
              ["Stock", "How many you have. At 0 it shows “Sold out”."],
              ["On", "Untick to hide this size without deleting it."],
            ]}
          />
        </section>

        <section className="flex flex-col gap-4 rounded-[24px] bg-cream p-5 md:p-6">
          <h2 className="font-serif text-[22px]">Search engines</h2>
          <Hint>How this product looks in Google results. Leave both empty to use the name and tagline.</Hint>
          <label className="flex flex-col gap-1.5"><span className={lbl}>SEO title <span className="text-taupe">({v.seoTitle.length}/70)</span></span>
            <input className={input} value={v.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} maxLength={70} placeholder={`${v.name} | Skincare for melanin-rich skin`} />
          </label>
          <label className="flex flex-col gap-1.5"><span className={lbl}>SEO description <span className="text-taupe">({v.seoDescription.length}/160)</span></span>
            <textarea className={area} value={v.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} maxLength={160} />
          </label>
        </section>
      </div>

      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-4 rounded-[24px] bg-cream p-5 md:p-6">
          <div className="flex flex-col gap-1.5"><label className="flex flex-col gap-1.5"><span className={lbl}>Status</span>
            <select className={input} value={v.status} onChange={(e) => set("status", e.target.value as ProductFormValue["status"])} name="status">
              <option value="draft">Draft (hidden)</option><option value="active">Active (on the store)</option><option value="archived">Archived</option>
            </select></label>
            <Hint>Only &ldquo;Active&rdquo; products show on the store.</Hint>
          </div>
          <div className="flex flex-col gap-1.5"><label className="flex flex-col gap-1.5"><span className={lbl}>Category</span>
            <select className={input} value={v.categoryId ?? ""} onChange={(e) => set("categoryId", e.target.value ? Number(e.target.value) : null)}>
              <option value="">None</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
            <Hint>The shop filter it appears under.</Hint>
          </div>
          <div className="flex flex-col gap-1.5"><label className="flex flex-col gap-1.5"><span className={lbl}>Ritual step</span>
            <select className={input} value={v.step} onChange={(e) => set("step", e.target.value as Step)}>
              {STEPS.map((st) => <option key={st} value={st}>{STEP_LABEL[st]}</option>)}
            </select></label>
            <Hint>Where it fits in a routine. Used to order products and by the skin quiz.</Hint>
          </div>
          <div className="flex flex-col gap-1.5"><label className="flex flex-col gap-1.5"><span className={lbl}>Days one unit lasts</span>
            <input className={input} type="number" min={7} max={365} value={v.daysSupply} onChange={(e) => set("daysSupply", Number(e.target.value))} /></label>
            <Hint>Roughly how long one bottle lasts. Customers get a &ldquo;Running low?&rdquo; email near that day.</Hint>
          </div>
          <div className="flex flex-col gap-1"><label className="flex flex-col gap-1">
            <span className="flex items-center gap-2"><input type="checkbox" checked={v.featured} onChange={(e) => set("featured", e.target.checked)} className={box} /> Featured on the home page</span></label>
            <Hint>Shows it in the home page picks and gives it a small boost in the skin quiz.</Hint>
          </div>
        </section>
        <section className="flex flex-col gap-2 rounded-[24px] bg-cream p-5 md:p-6">
          <p className={lbl}>Concerns</p>
          <Hint className="mb-1">Tick what it helps with. It then shows on those concern pages and in quiz results.</Hint>
          {concerns.map((o) => (
            <label key={o.id} className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" checked={v.concernIds.includes(o.id)} onChange={(e) => set("concernIds", e.target.checked ? [...v.concernIds, o.id] : v.concernIds.filter((x) => x !== o.id))} className={box} />
              {o.name}
            </label>
          ))}
          <p className={`${lbl} mt-4`}>Suits skin types (none ticked = all)</p>
          {SKIN_TYPES.map((t) => (
            <label key={t} className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" checked={v.skinTypes.includes(t)} onChange={(e) => set("skinTypes", e.target.checked ? [...v.skinTypes, t] : v.skinTypes.filter((x) => x !== t))} className={box} />
              {SKIN_TYPE_LABEL[t]}
            </label>
          ))}
        </section>
        {error ? <p className="rounded-[16px] bg-blush p-4 text-[14px]" role="alert" data-testid="product-error">{error}</p> : null}
        <button type="submit" disabled={pending} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-espresso text-[11px] tracking-[0.2em] text-ivory uppercase" data-testid="save-product">
          {pending ? <Loader2 className="size-4 animate-spin" /> : null} {v.id ? "Save changes" : "Create product"}
        </button>
        {v.id && v.status === "active" ? <Link href={`/product/${v.slug}`} target="_blank" className="text-center text-[13px] underline decoration-gold underline-offset-4">View on store</Link> : null}
      </div>
    </form>
  );
}

type Img = { id: number; url: string; alt: string };

/** Upload (real images only), drag-and-drop + arrow reordering, alt text, remove. */
export function ImageManager({ productId, images: initial }: { productId: number; images: Img[] }) {
  const [images, setImages] = useState(initial);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();

  const persist = (next: Img[]) => {
    setImages(next);
    start(async () => void done(await reorderImages(productId, next.map((i) => i.id))));
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length) return;
    const next = [...images];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    persist(next);
  };

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setUploading(true);
    const added: Img[] = [];
    for (const f of Array.from(files)) {
      const fd = new FormData();
      fd.set("file", f);
      fd.set("productId", String(productId));
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({}))) as { error?: string; url?: string; image?: Img };
      if (!res.ok || !body.image) {
        setError(`${f.name}: ${body.error ?? "Upload failed"}`);
        continue;
      }
      added.push(body.image);
    }
    setImages((x) => [...x, ...added]);
    if (added.length) toast(`${added.length} photo${added.length === 1 ? "" : "s"} uploaded`);
    setUploading(false);
    if (file.current) file.current.value = "";
  }

  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-cream p-5 md:p-6" data-testid="image-manager">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-[22px]">Photos <span className="text-[13px] text-taupe">(first is the cover; drag to reorder)</span></h2>
        <button type="button" onClick={() => file.current?.click()} disabled={uploading} className="inline-flex h-10 items-center gap-2 rounded-full bg-espresso px-5 text-[11px] tracking-[0.2em] text-ivory uppercase">
          {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Upload
        </button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => upload(e.target.files)} data-testid="image-upload-input" />
      </div>
      <p className="text-[12px] text-taupe">JPG, PNG, WebP or AVIF · at least 400px · max 4 MB. Photos are converted to WebP and location data is removed.</p>
      {error ? <p className="rounded-[16px] bg-blush p-3 text-[14px]" role="alert" data-testid="upload-error">{error}</p> : null}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
        {images.map((img, i) => (
          <li
            key={img.id}
            draggable
            onDragStart={() => setDragId(img.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragId === null || dragId === img.id) return;
              move(images.findIndex((x) => x.id === dragId), i);
              setDragId(null);
            }}
            className={cn("flex flex-col gap-2 rounded-[20px] border border-line bg-ivory p-2", dragId === img.id && "opacity-50")}
            data-testid="product-image"
          >
            <div className="relative aspect-square overflow-hidden rounded-[14px] bg-mist">
              <Image src={img.url} alt={img.alt} fill sizes="200px" className="object-cover" />
              {i === 0 ? <span className="absolute top-2 left-2 rounded-full bg-espresso px-2 py-0.5 text-[10px] tracking-[0.16em] text-ivory uppercase">Cover</span> : null}
              <GripVertical className="absolute top-2 right-2 size-5 rounded bg-ivory/80 text-espresso" aria-hidden />
            </div>
            <input
              defaultValue={img.alt}
              placeholder="Alt text (describe the photo)"
              onBlur={(e) => e.target.value !== img.alt && start(async () => void done(await updateImageAlt(img.id, e.target.value)))}
              className="h-9 rounded-full border border-line bg-cream px-3 text-[12px]"
              aria-label="Alt text"
            />
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move earlier" className="inline-flex size-9 items-center justify-center rounded-full hover:bg-mist disabled:opacity-30"><ArrowUp className="size-4" /></button>
              <button type="button" onClick={() => move(i, i + 1)} disabled={i === images.length - 1} aria-label="Move later" className="inline-flex size-9 items-center justify-center rounded-full hover:bg-mist disabled:opacity-30" data-testid="move-later"><ArrowDown className="size-4" /></button>
              <button
                type="button"
                onClick={async () => {
                  if (!(await confirm({ title: "Remove this photo?", confirmLabel: "Remove", destructive: true }))) return;
                  setImages((x) => x.filter((y) => y.id !== img.id));
                  start(async () => void done(await removeImage(img.id)));
                }}
                aria-label="Remove photo"
                className="ml-auto inline-flex size-9 items-center justify-center rounded-full text-taupe hover:bg-mist"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      {!images.length ? <p className="text-[14px] text-taupe">No photos yet. Products without a photo still show, but sell far less.</p> : null}
    </section>
  );
}
