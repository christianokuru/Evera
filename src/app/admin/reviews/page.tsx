import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";
import { Stars } from "@/components/store/bits";
import { ReviewActions } from "@/features/admin/components/admin-forms";
import { AdminHeader, Empty } from "@/features/admin/components/ui";
import { requireAdmin } from "@/features/auth/session";
import { listForAdmin } from "@/features/reviews/repository";
import { formatDate } from "@/lib/format";
import { isSkinType, SKIN_TYPE_LABEL } from "@/lib/skin";

export const metadata: Metadata = { title: "Reviews" };
export const instant = false;

const TABS = ["pending", "approved", "rejected"] as const;

export default async function ReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = TABS.find((t) => t === sp.status) ?? "pending";
  const rows = await listForAdmin(status);
  return (
    <div className="flex flex-col gap-5">
      <AdminHeader title="Reviews" sub="Verified buyers only. Nothing shows on the store until you approve it." />
      <nav className="flex gap-2">
        {TABS.map((t) => (
          <Link key={t} href={`/admin/reviews?status=${t}`} aria-current={t === status ? "page" : undefined} className={cn("rounded-full px-4 py-2 text-[13px] capitalize", t === status ? "bg-espresso text-ivory" : "bg-cream")}>
            {t}
          </Link>
        ))}
      </nav>
      {rows.length ? (
        <ul className="grid gap-4 xl:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 rounded-[24px] bg-cream p-5" data-testid="review-row">
              <div className="flex items-center justify-between gap-3">
                <Link href={`/product/${r.productSlug}`} target="_blank" className="font-serif text-[20px]">
                  {r.productName}
                </Link>
                <Stars value={r.rating} />
              </div>
              {r.title ? <p className="text-[15px]">{r.title}</p> : null}
              <p className="text-[14px] text-espresso/85">{r.body}</p>
              <p className="text-[12px] text-taupe">
                {r.authorName} · {isSkinType(r.skinType) ? SKIN_TYPE_LABEL[r.skinType] : r.skinType} skin · {formatDate(r.createdAt)}
              </p>
              <ReviewActions id={r.id} status={r.status} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No {status} reviews.</Empty>
      )}
    </div>
  );
}
