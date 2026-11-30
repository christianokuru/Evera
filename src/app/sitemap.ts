import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { articles } from "@/content/articles";
import { getActiveProductSlugs, getBundles, getCategories, getConcerns } from "@/features/catalogue/repository";
import { siteConfig } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const u = (p: string) => `${siteConfig.url}${p}`;
  const [products, categories, concerns, bundles] = await Promise.all([getActiveProductSlugs(), getCategories(), getConcerns(), getBundles()]);
  const pages = ["/", "/shop", "/concerns", "/rituals", "/quiz", "/journal", "/about", "/faq", "/shipping", "/returns", "/contact", "/track", "/privacy", "/terms"];
  return [
    ...pages.map((p) => ({ url: u(p), changeFrequency: "weekly" as const, priority: p === "/" ? 1 : 0.6 })),
    ...products.map((p) => ({ url: u(`/product/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.9 })),
    ...categories.map((c) => ({ url: u(`/category/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...concerns.map((c) => ({ url: u(`/concerns/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...bundles.map((b) => ({ url: u(`/rituals/${b.slug}`), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...articles.map((a) => ({ url: u(`/journal/${a.slug}`), lastModified: new Date(a.published), changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
}
