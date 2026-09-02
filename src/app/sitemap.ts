import { CATEGORIES } from "@/lib/categories";
import { REGIONS } from "@/lib/regions";
import { getSiteUrl } from "@/lib/site";
import { ensureArticles, listPublicArticles } from "@/lib/store";
import { postedAt } from "@/lib/utils";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await ensureArticles();
  const site = getSiteUrl();
  const articles = listPublicArticles();
  const now = new Date();

  const staticRoutes = [
    "",
    "/trending",
    "/about",
    "/editorial-policy",
    "/privacy",
    "/contact",
    ...CATEGORIES.map((category) => `/category/${category.slug}`),
    ...REGIONS.map((region) => `/region/${region.slug}`),
  ].map((path) => ({
    url: `${site}${path}`,
    lastModified: now,
    changeFrequency: "hourly" as const,
    priority: path === "" ? 1 : 0.7,
  }));

  const articleRoutes = articles.map((article) => ({
    url: `${site}/news/${article.slug}`,
    lastModified: new Date(article.updatedAt || postedAt(article)),
    changeFrequency: "daily" as const,
    priority: 0.9,
  }));

  const tags = [...new Set(articles.flatMap((article) => article.tags))].slice(0, 500);
  const tagRoutes = tags.map((tag) => ({
    url: `${site}/tag/${encodeURIComponent(tag)}`,
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.4,
  }));

  return [...staticRoutes, ...articleRoutes, ...tagRoutes];
}
