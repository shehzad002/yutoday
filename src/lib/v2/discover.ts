/**
 * V2 balanced discovery — US/UK/CA/AU + diversified desks.
 * Does not call LLM. Cheap RSS only.
 */

import { fetchRssItems, mapLimit } from "../rss";
import {
  googleNewsSearchUrl,
  googleNewsTopUrl,
  googleNewsTopicUrl,
} from "../google-news";
import { discoverPublisherRss } from "../publisher-rss";
import { mergeDiscovered } from "../news";
import type { DiscoveredNewsItem } from "../types";

const V2_COUNTRIES = [
  { gl: "US", label: "US", weight: 0.4 },
  { gl: "GB", label: "UK", weight: 0.2 },
  { gl: "CA", label: "CA", weight: 0.2 },
  { gl: "AU", label: "AU", weight: 0.2 },
] as const;

const TOPICS: { topic: string; hint: string }[] = [
  { topic: "NATION", hint: "politics" },
  { topic: "BUSINESS", hint: "business" },
  { topic: "TECHNOLOGY", hint: "technology" },
  { topic: "SPORTS", hint: "sports" },
  { topic: "SCIENCE", hint: "science" },
  { topic: "HEALTH", hint: "health" },
  { topic: "WORLD", hint: "world" },
  { topic: "ENTERTAINMENT", hint: "entertainment" },
];

function toItems(
  items: Awaited<ReturnType<typeof fetchRssItems>>,
  country: string,
  categoryHint?: string,
): DiscoveredNewsItem[] {
  return items.map((item) => ({
    title: item.title,
    url: item.url,
    description: item.description,
    sourceName: item.sourceName,
    publishedAt: item.publishedAt,
    thumbnail: item.thumbnail ? { src: item.thumbnail } : undefined,
    discovery: "google-rss" as const,
    country,
    categoryHint,
  }));
}

export type V2DiscoveryStats = {
  discovered_US: number;
  discovered_UK: number;
  discovered_CA: number;
  discovered_AU: number;
  discovered_other: number;
  byCategory: Record<string, number>;
  notes: string[];
  warnings: string[];
};

function countGeo(items: DiscoveredNewsItem[]): V2DiscoveryStats {
  const stats: V2DiscoveryStats = {
    discovered_US: 0,
    discovered_UK: 0,
    discovered_CA: 0,
    discovered_AU: 0,
    discovered_other: 0,
    byCategory: {},
    notes: [],
    warnings: [],
  };
  for (const it of items) {
    const c = (it.country || "").toUpperCase();
    if (c === "US" || c === "USA") stats.discovered_US += 1;
    else if (c === "GB" || c === "UK") stats.discovered_UK += 1;
    else if (c === "CA") stats.discovered_CA += 1;
    else if (c === "AU") stats.discovered_AU += 1;
    else stats.discovered_other += 1;
    const cat = it.categoryHint || "unknown";
    stats.byCategory[cat] = (stats.byCategory[cat] || 0) + 1;
  }
  for (const [label, n] of [
    ["US", stats.discovered_US],
    ["UK", stats.discovered_UK],
    ["CA", stats.discovered_CA],
    ["AU", stats.discovered_AU],
  ] as const) {
    if (n === 0) stats.warnings.push(`ZERO_DISCOVERY_${label}`);
  }
  return stats;
}

/**
 * Balanced four-country discovery for V2. Caps politics share in the returned set.
 */
export async function discoverV2Stories(): Promise<{
  items: DiscoveredNewsItem[];
  stats: V2DiscoveryStats;
}> {
  const jobs: { url: string; country: string; hint?: string }[] = [];
  for (const c of V2_COUNTRIES) {
    jobs.push({ url: googleNewsTopUrl(c.gl), country: c.gl });
    for (const t of TOPICS) {
      jobs.push({ url: googleNewsTopicUrl(t.topic, c.gl), country: c.gl, hint: t.hint });
    }
  }
  // Extra UK/CA/AU searches to offset US gravity
  for (const q of ["breaking news", "prime minister", "parliament", "economy"]) {
    jobs.push({ url: googleNewsSearchUrl(q, "GB", "1d"), country: "GB", hint: "politics" });
    jobs.push({ url: googleNewsSearchUrl(q, "CA", "1d"), country: "CA", hint: "politics" });
    jobs.push({ url: googleNewsSearchUrl(q, "AU", "1d"), country: "AU", hint: "politics" });
  }
  for (const q of ["technology", "business", "sports", "health", "science"]) {
    jobs.push({ url: googleNewsSearchUrl(q, "GB", "1d"), country: "GB", hint: q });
    jobs.push({ url: googleNewsSearchUrl(q, "CA", "1d"), country: "CA", hint: q });
    jobs.push({ url: googleNewsSearchUrl(q, "AU", "1d"), country: "AU", hint: q });
  }

  const errors: string[] = [];
  const batches = await mapLimit(jobs, 12, async (job) => {
    try {
      return toItems(await fetchRssItems(job.url, "Google News"), job.country, job.hint);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "rss_fail");
      return [] as DiscoveredNewsItem[];
    }
  });

  let publisherItems: DiscoveredNewsItem[] = [];
  try {
    const pub = await discoverPublisherRss();
    publisherItems = pub.items.filter((i) => {
      const c = (i.country || "").toUpperCase();
      return ["US", "USA", "GB", "UK", "CA", "AU"].includes(c) || !i.country;
    });
    // Prefer target-desk feeds; keep unlabelled only if URL/host looks target
    publisherItems = publisherItems.filter((i) => {
      const c = (i.country || "").toUpperCase();
      if (["US", "USA", "GB", "UK", "CA", "AU"].includes(c)) return true;
      const u = (i.url || "").toLowerCase();
      return /\.uk\/|\.ca\/|\.au\/|bbc\.|cbc\.|abc\.net\.au|theguardian|smh\.|nytimes|reuters|apnews/.test(u);
    });
  } catch {
    errors.push("publisher_rss_failed");
  }

  let items = mergeDiscovered([batches.flat(), publisherItems]);

  // Soft rebalance: if US > 55% of pool, downsample US politics first
  const us = items.filter((i) => /^(US|USA)$/i.test(i.country || ""));
  const nonUs = items.filter((i) => !/^(US|USA)$/i.test(i.country || ""));
  if (us.length > nonUs.length * 1.4) {
    const usPol = us.filter((i) => i.categoryHint === "politics");
    const usOther = us.filter((i) => i.categoryHint !== "politics");
    const keepPol = usPol.slice(0, Math.max(40, Math.floor(usOther.length * 0.6)));
    items = mergeDiscovered([nonUs, usOther, keepPol]);
  }

  // Soft category diversity: cap politics at ~35% of discovery set
  const politics = items.filter((i) => i.categoryHint === "politics");
  const rest = items.filter((i) => i.categoryHint !== "politics");
  if (politics.length > rest.length * 0.55) {
    items = mergeDiscovered([rest, politics.slice(0, Math.floor(rest.length * 0.55))]);
  }

  const stats = countGeo(items);
  stats.notes.push(`v2_google_jobs=${jobs.length}`);
  stats.notes.push(`publisher_target_country_items=${publisherItems.length}`);
  if (errors.length) stats.notes.push(`rss_errors=${errors.slice(0, 5).join("|")}`);
  return { items, stats };
}
