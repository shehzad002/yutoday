import { REGION_EXTRA, REGIONS } from "./regions";
import type { DiscoveredNewsItem } from "./types";
import { cleanHeadline } from "./utils";

type GdeltArticle = {
  url?: string;
  title?: string;
  seendate?: string;
  socialimage?: string;
  domain?: string;
  sourcecountry?: string;
};

const GDELT_URL = "https://api.gdeltproject.org/api/v2/doc/doc";

const COUNTRY_QUERIES = [
  ...REGIONS.map((region) => region.country),
  ...REGION_EXTRA.map((entry) => entry.country),
];

function gdeltCountryName(code: string) {
  const names: Record<string, string> = {
    US: "United States",
    CA: "Canada",
    GB: "United Kingdom",
    DE: "Germany",
    FR: "France",
    IN: "India",
    JP: "Japan",
    KR: "South Korea",
    ID: "Indonesia",
    HK: "Hong Kong",
    NZ: "New Zealand",
    AU: "Australia",
    ZA: "South Africa",
    AE: "United Arab Emirates",
    SA: "Saudi Arabia",
    IL: "Israel",
    EG: "Egypt",
  };
  return names[code] || code;
}

async function fetchGdelt(query: string, maxrecords = 50) {
  const url = new URL(GDELT_URL);
  url.searchParams.set("query", query);
  url.searchParams.set("mode", "ArtList");
  url.searchParams.set("maxrecords", String(maxrecords));
  url.searchParams.set("timespan", "24h");
  url.searchParams.set("format", "json");
  url.searchParams.set("sort", "DateDesc");

  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json", "User-Agent": "YuTodayLocalIngest/1.0" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`GDELT request failed (${response.status})`);
  }
  const text = await response.text();
  if (!text.trim()) return [] as GdeltArticle[];
  const data = JSON.parse(text) as { articles?: GdeltArticle[] };
  return data.articles || [];
}

function toItem(article: GdeltArticle, country?: string): DiscoveredNewsItem | null {
  if (!article.title || !article.url) return null;
  const seen = article.seendate
    ? Date.parse(
        article.seendate.replace(
          /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,
          "$1-$2-$3T$4:$5:$6Z",
        ),
      )
    : NaN;
  return {
    title: cleanHeadline(article.title),
    url: article.url,
    sourceName: article.domain,
    publishedAt: Number.isNaN(seen) ? undefined : new Date(seen).toISOString(),
    thumbnail: article.socialimage ? { src: article.socialimage } : undefined,
    discovery: "gdelt",
    country: country || article.sourcecountry,
    categoryHint: "world",
  };
}

export async function discoverGdeltGaps(existingUrls: Set<string>, needed = 80) {
  const countries = [...new Set(COUNTRY_QUERIES)];
  const queries = [
    ...countries.slice(0, 8).map((code) => `sourcelang:english sourcecountry:${code}`),
    ...countries.slice(8, 14).map((code) => `sourcelang:english ${gdeltCountryName(code)}`),
    "sourcelang:english (nigeria OR kenya OR indonesia OR ghana OR pakistan OR ukraine OR ethiopia)",
    "sourcelang:english (local OR municipal OR provincial OR township)",
  ];

  const items: DiscoveredNewsItem[] = [];
  const errors: string[] = [];

  for (const query of queries) {
    try {
      const articles = await fetchGdelt(query, 50);
      for (const article of articles) {
        const item = toItem(article);
        if (!item || existingUrls.has(item.url)) continue;
        items.push(item);
        existingUrls.add(item.url);
      }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "GDELT failed");
    }
    if (items.length >= needed) break;
  }

  return { items, errors };
}
