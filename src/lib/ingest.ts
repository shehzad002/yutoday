import { writeArticleFromNews } from "./ai";
import { fetchBraveNews, isFreshEnough, newsTimestamp } from "./brave";
import { CATEGORIES } from "./categories";
import { REGION_EXTRA, REGIONS, inferRegion } from "./regions";
import { articleExistsBySource, ensureArticles, saveArticle, storyAlreadyCovered, uniqueSlug } from "./store";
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
  seen: { title: string; sourceUrl: string; slug: string }[],
  maxPublish: number,
) {
  let published = 0;
  const pool = [...items]
    .sort((a, b) => newsTimestamp(b) - newsTimestamp(a))
    .filter((item) => isFreshEnough(item, 24));

  const candidates = pool.length ? pool : [...items].slice(0, limit);

  for (const item of candidates) {
    if (published >= limit || result.published >= maxPublish) break;
    if (articleExistsBySource(item.url) || storyAlreadyCovered(item.title, item.url, seen)) {
      result.skipped += 1;
      continue;
    }
    try {
      const category = inferCategory(item) || fallbackCategory;
      const draft = await writeArticleFromNews(item, category, region);
      if (storyAlreadyCovered(draft.title, item.url, seen, draft.slug || slugify(draft.title))) {
        result.skipped += 1;
        continue;
      }
      const slug = uniqueSlug(draft.slug || slugify(draft.title));
      const saved = await saveArticle({ ...draft, slug, region });
      seen.push({ title: saved.title, sourceUrl: saved.sourceUrl, slug: saved.slug });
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

let ingestInFlight: Promise<IngestResult> | null = null;

export async function ingestNews(options: IngestOptions = {}): Promise<IngestResult> {
  if (ingestInFlight) return ingestInFlight;
  ingestInFlight = runIngest(options).finally(() => {
    ingestInFlight = null;
  });
  return ingestInFlight;
}

async function runIngest(options: IngestOptions = {}): Promise<IngestResult> {
  await ensureArticles(true);
  // Smaller batches keep the site fast and avoid flooding the homepage.
  const limitPerJob = options.limitPerCategory ?? 1;
  const maxPublish = 6;
  const result: IngestResult = {
    fetched: 0,
    published: 0,
    skipped: 0,
    errors: [],
    slugs: [],
  };
  const seen: { title: string; sourceUrl: string; slug: string }[] = [];

  const queryIndex = Math.floor(Date.now() / 900_000) % 2;
  const allJobs = [
    ...REGIONS.map((region) => ({
      country: region.country,
      query: region.queries[queryIndex] || region.queries[0],
      region: region.slug,
    })),
    ...REGION_EXTRA,
  ];
  // Rotate desks so each run only covers a few regions.
  const offset = Math.floor(Date.now() / 900_000) % allJobs.length;
  const jobs = [...allJobs.slice(offset), ...allJobs.slice(0, offset)].slice(0, 4);

  for (const job of jobs) {
    if (result.published >= maxPublish) break;
    try {
      const items = await fetchBraveNews(job.query, 12, job.country);
      result.fetched += items.length;
      await publishItems(items, "world", job.region, limitPerJob, result, seen, maxPublish);
    } catch (error) {
      result.errors.push(
        `${job.region}: ${error instanceof Error ? error.message : "Unknown ingest error"}`,
      );
    }
  }

  const topic = CATEGORIES[Math.floor(Date.now() / 900_000) % CATEGORIES.length];
  if (topic && !options.categories?.length && result.published < maxPublish) {
    try {
      const items = await fetchBraveNews(`latest ${topic.label.toLowerCase()} news`, 10, "US");
      result.fetched += items.length;
      const region = inferRegion(`${topic.label} ${items[0]?.title || ""}`);
      await publishItems(items, topic.slug, region, 1, result, seen, maxPublish);
    } catch (error) {
      result.errors.push(
        `${topic.slug}: ${error instanceof Error ? error.message : "Unknown ingest error"}`,
      );
    }
  }

  return result;
}
