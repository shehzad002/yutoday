import type { FeedItem } from "./pg";
import type { Article } from "./types";

type CatalogEntry = {
  slug: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  excerpt: string;
  lead: string;
  category: string;
  region: string;
  tags: string[];
  keywords: string[];
  thumbnail: string;
  sourceUrl: string;
  sourceName: string;
  publishedAt: string;
  updatedAt: string;
  readTimeMinutes: number;
  views: number;
  onDemand?: boolean;
};

function apiBase() {
  return (process.env.NEWS_API_URL || "").replace(/\/$/, "");
}

function headers() {
  const secret = process.env.NEWS_API_SECRET || "";
  return {
    authorization: `Bearer ${secret}`,
    accept: "application/json",
  };
}

export function newsApiEnabled() {
  return Boolean(apiBase() && process.env.NEWS_API_SECRET);
}

export async function fetchRemoteCatalog() {
  const response = await fetch(`${apiBase()}/v1/catalog`, {
    headers: headers(),
    next: { revalidate: 180 },
  });
  if (!response.ok) throw new Error(`news-api catalog ${response.status}`);
  const data = (await response.json()) as { articles?: CatalogEntry[] };
  return data.articles || [];
}

export async function fetchRemoteFeed(opts: {
  page?: number;
  limit?: number;
  category?: string;
  region?: string;
}) {
  const params = new URLSearchParams();
  if (opts.page) params.set("page", String(opts.page));
  if (opts.limit) params.set("limit", String(opts.limit));
  if (opts.category) params.set("category", opts.category);
  if (opts.region) params.set("region", opts.region);
  const response = await fetch(`${apiBase()}/v1/feed?${params}`, {
    headers: headers(),
    next: { revalidate: 30 },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`news-api feed ${response.status}`);
  const data = (await response.json()) as {
    articles?: FeedItem[];
    total?: number;
    page?: number;
    totalPages?: number;
  };
  return {
    articles: data.articles || [],
    total: data.total || 0,
    page: data.page || 1,
    totalPages: data.totalPages || 1,
  };
}

export async function postRemoteArticle(article: Article) {
  const response = await fetch(`${apiBase()}/v1/articles`, {
    method: "POST",
    headers: { ...headers(), "content-type": "application/json" },
    body: JSON.stringify(article),
  });
  if (!response.ok) throw new Error(`news-api save ${response.status}`);
}

/** Bulk flip on_demand → public after accidental demotion. */
export async function restoreAllPublicRemote() {
  const response = await fetch(`${apiBase()}/v1/restore-public`, {
    method: "POST",
    headers: headers(),
  });
  if (response.status === 404) return { restored: 0, supported: false as const };
  if (!response.ok) throw new Error(`news-api restore ${response.status}`);
  const data = (await response.json()) as { restored?: number };
  return { restored: data.restored || 0, supported: true as const };
}

export async function fetchRemoteArticle(slug: string) {
  const response = await fetch(`${apiBase()}/v1/articles/${encodeURIComponent(slug)}`, {
    headers: headers(),
    next: { revalidate: 60 },
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`news-api article ${response.status}`);
  const data = (await response.json()) as { article?: Article };
  return data.article;
}

/** Withdraw every published story except the keep slug list. */
export async function withdrawExceptRemote(slugs: string[]) {
  const response = await fetch(`${apiBase()}/v1/withdraw-except`, {
    method: "POST",
    headers: { ...headers(), "content-type": "application/json" },
    body: JSON.stringify({ slugs }),
  });
  if (response.status === 404) return { withdrawn: 0, supported: false as const };
  if (!response.ok) throw new Error(`news-api withdraw-except ${response.status}`);
  const data = (await response.json()) as { withdrawn?: number };
  return { withdrawn: data.withdrawn || 0, supported: true as const };
}
