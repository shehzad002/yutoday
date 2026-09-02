import { CATEGORIES } from "@/lib/categories";
import { REGIONS } from "@/lib/regions";
import { getSiteUrl } from "@/lib/site";
import { ensureArticles, listArticles } from "@/lib/store";
import { postedAt } from "@/lib/utils";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await ensureArticles();
  const site = getSiteUrl();
  const articles = listArticles();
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
    lastModified: new Date(),
    changeFrequency: "hourly" as const,
    priority: path === "" ? 1 : 0.7,
  }));

  const articleRoutes = articles.map((article) => ({
    url: `${site}/news/${article.slug}`,
    lastModified: new Date(postedAt(article)),
    changeFrequency: "hourly" as const,
    priority: 0.9,
  }));

  const tags = [...new Set(articles.flatMap((article) => article.tags))];
  const tagRoutes = tags.map((tag) => ({
    url: `${site}/tag/${tag}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: 0.5,
  }));

  return [...staticRoutes, ...articleRoutes, ...tagRoutes];
}
