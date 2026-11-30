"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { SORTS } from "../sorts";

/** Sort dropdown that keeps the other filters in the URL. */
export function SortSelect({ value }: { value: string }) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Sort by</span>
      <select
        className="field h-10 w-auto pr-10 pl-4 text-[13px]"
        value={value}
        onChange={(e) => {
          const next = new URLSearchParams(params);
          if (e.target.value === "featured") next.delete("sort");
          else next.set("sort", e.target.value);
          router.push(`?${next.toString()}`, { scroll: false });
        }}
      >
        {Object.entries(SORTS).map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
