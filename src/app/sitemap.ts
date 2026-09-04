import { CATEGORIES } from "@/lib/categories";
import { REGIONS } from "@/lib/regions";
import { getSiteUrl } from "@/lib/site";
import { ensureArticles, listSearchableArticles } from "@/lib/store";
import { postedAt } from "@/lib/utils";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

function articlePriority(published: string) {
  const ageHours = Math.max(0, (Date.now() - new Date(published).getTime()) / 3_600_000);
  if (ageHours < 6) return 1;
  if (ageHours < 24) return 0.95;
  if (ageHours < 72) return 0.9;
  if (ageHours < 168) return 0.8;
  return 0.6;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await ensureArticles();
  const site = getSiteUrl();
  const articles = [...listSearchableArticles()].sort(
    (a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime(),
  );
  const now = new Date();

  const staticRoutes = [
    "",
    "/latest",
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
    priority: path === "" || path === "/latest" ? 1 : 0.7,
  }));

  // Newest stories first so crawlers see fresh URLs at the top of the sitemap.
  const articleRoutes = articles.map((article) => {
    const published = postedAt(article);
    return {
      url: `${site}/news/${article.slug}`,
      lastModified: new Date(article.updatedAt || published),
      changeFrequency: "hourly" as const,
      priority: articlePriority(published),
    };
  });

  const tags = [...new Set(articles.flatMap((article) => article.tags))].slice(0, 500);
  const tagRoutes = tags.map((tag) => ({
    url: `${site}/tag/${encodeURIComponent(tag)}`,
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.4,
  }));

  return [...staticRoutes, ...articleRoutes, ...tagRoutes];
}
