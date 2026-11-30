import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/store/bits";
import { buttonVariants } from "@/components/ui/button";
import { SKIN_TYPE_LABEL, SKIN_TYPES, STEP_LABEL, STEPS } from "@/lib/skin";
import { getCategories, getConcerns } from "../repository";
import { listProducts, parseSort, type ShopFilter } from "../service";
import { ProductGrid } from "./product-card";
import { SortSelect } from "./sort-select";

type Params = Record<string, string | undefined>;

/** Build a URL that toggles one filter and keeps the rest. */
function hrefWith(base: string, current: Params, key: string, value: string | null) {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries(current)) if (v && k !== key) next.set(k, v);
  if (value) next.set(key, value);
  const qs = next.toString();
  return qs ? `${base}?${qs}` : base;
}

function FilterRow({ label, items, base, current, param }: { label: string; items: { value: string; label: string }[]; base: string; current: Params; param: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="eyebrow hidden w-24 shrink-0 md:block">{label}</span>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        <Link href={hrefWith(base, current, param, null)} className="chip h-9 shrink-0 text-[13px]" data-active={!current[param]}>
          All
        </Link>
        {items.map((it) => (
          <Link
            key={it.value}
            href={hrefWith(base, current, param, current[param] === it.value ? null : it.value)}
            className="chip h-9 shrink-0 text-[13px]"
            data-active={current[param] === it.value}
            scroll={false}
          >
            {it.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Shared listing for /shop, /category/[slug] and /concerns/[slug]. Fixed filters hide their row. */
export async function ShopListing({ base, params, fixed = {} }: { base: string; params: Params; fixed?: ShopFilter }) {
  const filter: ShopFilter = {
    category: fixed.category ?? params.category,
    concern: fixed.concern ?? params.concern,
    skin: params.skin,
    step: params.step,
    q: params.q?.slice(0, 60),
    sort: params.sort,
  };
  const [products, categories, concerns] = await Promise.all([listProducts(filter), getCategories(), getConcerns()]);
  const current: Params = { category: params.category, concern: params.concern, skin: params.skin, step: params.step, sort: params.sort, q: params.q };
  const active = Object.entries(current).some(([k, v]) => v && k !== "sort");

  return (
    <>
      <div className="flex flex-col gap-3 border-y border-line py-5">
        {fixed.category ? null : <FilterRow label="Category" param="category" base={base} current={current} items={categories.map((c) => ({ value: c.slug, label: c.name }))} />}
        {fixed.concern ? null : <FilterRow label="Concern" param="concern" base={base} current={current} items={concerns.map((c) => ({ value: c.slug, label: c.name }))} />}
        <FilterRow label="Skin type" param="skin" base={base} current={current} items={SKIN_TYPES.map((s) => ({ value: s, label: SKIN_TYPE_LABEL[s] }))} />
        <FilterRow label="Step" param="step" base={base} current={current} items={STEPS.map((s) => ({ value: s, label: STEP_LABEL[s] }))} />
      </div>
      <div className="my-6 flex items-center justify-between gap-4">
        <p className="text-[14px] text-taupe" aria-live="polite">
          {products.length} {products.length === 1 ? "product" : "products"}
          {params.q ? (
            <>
              {" "}
              for <span className="text-espresso">&ldquo;{params.q}&rdquo;</span>
            </>
          ) : null}
        </p>
        <Suspense fallback={<span className="h-10 w-40" />}>
          <SortSelect value={parseSort(params.sort)} />
        </Suspense>
      </div>
      {products.length ? (
        <ProductGrid products={products} priorityCount={2} />
      ) : (
        <EmptyState
          title="Nothing matches, yet"
          body={params.q ? "Try a different word, like “serum” or “dark spots”, or take the skin quiz." : "Try removing a filter, or let the skin quiz choose for you."}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              {active ? (
                <Link href={base} className={buttonVariants({ variant: "outline" })}>
                  Clear filters
                </Link>
              ) : null}
              <Link href="/quiz" className={buttonVariants()}>
                Take the skin quiz
              </Link>
            </div>
          }
        />
      )}
    </>
  );
}
