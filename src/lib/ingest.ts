import { writeArticleFromNews } from "./ai";
import { fetchBraveNews, isFreshEnough, newsTimestamp } from "./brave";
import { CATEGORIES } from "./categories";
import { REGION_EXTRA, REGIONS, inferRegion } from "./regions";
import { articleExistsBySource, saveArticle, uniqueSlug } from "./store";
import type { BraveNewsResult } from "./types";
import { slugify } from "./utils";

export type IngestOptions = {
  limitPerCategory?: number;
  categories?: string[];
};

export type IngestResult = {
  fetched: number;
  published: number;
  skipped: number;
  errors: string[];
  slugs: string[];
};

function inferCategory(item: BraveNewsResult) {
  const text = `${item.title} ${item.description || ""}`.toLowerCase();
  const rules: [string, string[]][] = [
    ["sports", ["nfl", "nba", "mlb", "soccer", "football", "tennis", "olympics", "match"]],
    ["politics", ["election", "president", "congress", "senate", "white house", "governor", "vote"]],
    ["business", ["stock", "market", "economy", "fed", "inflation", "shares", "earnings"]],
    ["technology", ["apple", "google", "microsoft", "app", "chip", "software", "cyber"]],
    ["science", ["nasa", "space", "study", "researchers", "scientists"]],
    ["health", ["hospital", "vaccine", "cdc", "outbreak", "doctor", "medical"]],
    ["entertainment", ["movie", "oscar", "netflix", "celebrity", "album", "actor"]],
    ["climate", ["climate", "hurricane", "wildfire", "flood", "emissions"]],
  ];
  for (const [slug, words] of rules) {
    if (words.some((word) => text.includes(word))) return slug;
  }
  return "world";
}

async function publishItems(
  items: BraveNewsResult[],
  fallbackCategory: string,
  region: string,
  limit: number,
  result: IngestResult,
) {
  let published = 0;
  // Keep everything from the past day for SEO volume — even minor stories.
  const pool = [...items]
    .sort((a, b) => newsTimestamp(b) - newsTimestamp(a))
    .filter((item) => isFreshEnough(item, 24));

  const candidates = pool.length ? pool : [...items].slice(0, limit);

  for (const item of candidates) {
    if (published >= limit) break;
    if (articleExistsBySource(item.url)) {
      result.skipped += 1;
      continue;
    }
    try {
      const category = inferCategory(item) || fallbackCategory;
      const draft = await writeArticleFromNews(item, category, region);
      const slug = uniqueSlug(draft.slug || slugify(draft.title));
      const saved = saveArticle({ ...draft, slug, region });
      result.published += 1;
      result.slugs.push(saved.slug);
      published += 1;
    } catch (error) {
      result.errors.push(
        `${region}: ${error instanceof Error ? error.message : "Could not save story"}`,
      );
    }
  }
}

export async function ingestNews(options: IngestOptions = {}): Promise<IngestResult> {
  // More stories per desk = more SEO pages. Brave is throttled separately.
  const limitPerJob = options.limitPerCategory ?? 4;
  const result: IngestResult = {
    fetched: 0,
    published: 0,
    skipped: 0,
    errors: [],
    slugs: [],
  };

  const queryIndex = Math.floor(Date.now() / 300_000) % 2;
  const jobs = [
    ...REGIONS.map((region) => ({
      country: region.country,
      query: region.queries[queryIndex] || region.queries[0],
      region: region.slug,
    })),
    ...REGION_EXTRA,
  ];

  for (const job of jobs) {
    try {
      const items = await fetchBraveNews(job.query, 20, job.country);
      result.fetched += items.length;
      await publishItems(items, "world", job.region, limitPerJob, result);
    } catch (error) {
      result.errors.push(
        `${job.region}: ${error instanceof Error ? error.message : "Unknown ingest error"}`,
      );
    }
  }

  const topic = CATEGORIES[Math.floor(Date.now() / 300_000) % CATEGORIES.length];
  if (topic && !options.categories?.length) {
    try {
      const items = await fetchBraveNews(`latest ${topic.label.toLowerCase()} news`, 15, "US");
      result.fetched += items.length;
      const region = inferRegion(`${topic.label} ${items[0]?.title || ""}`);
      await publishItems(items, topic.slug, region, 3, result);
    } catch (error) {
      result.errors.push(
        `${topic.slug}: ${error instanceof Error ? error.message : "Unknown ingest error"}`,
      );
    }
  }

  return result;
}
