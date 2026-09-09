import { isKeptNewsSlug, keepModeEnabled } from "./keep-pages";
import { classifyNewsItems, clusterNewsItems, extractFacts, writeArticleFromNews } from "./ai";
import { SkipStoryError, hasEnoughSourceText, isCelebrityGossip, isNonNewsContent } from "./story-quality";
import { isRelatedHeadlineDump, titleLooksTruncated, cleanHeadline } from "./utils";
import { discoverStories } from "./discovery";
import { isFreshEnough, newsTimestamp } from "./news";
import { notifySearchEngines } from "./notify-index";
import { inferRegion, regionFromCountry } from "./regions";
import {
  articleExistsBySource,
  ensureArticles,
  listArticles,
  saveArticle,
  storyAlreadyCovered,
  uniqueSlug,
  updateArticle,
} from "./store";
import { clearThumbnail } from "./media";
import { enrichStories } from "./thumbnail";
import type { DiscoveredNewsItem } from "./types";
import { slugify } from "./utils";

export type IngestOptions = {
  limitPerCategory?: number;
  maxPublish?: number;
  categories?: string[];
};

export type IngestResult = {
  fetched: number;
  published: number;
  skipped: number;
  errors: string[];
  slugs: string[];
  discovery: {
    googleNews: number;
    publisherRss: number;
    gdelt: number;
    clusters: number;
  };
  notes: string[];
};

function itemRegion(item: DiscoveredNewsItem) {
  if (item.country) return regionFromCountry(item.country);
  return inferRegion(`${item.title} ${item.description || ""} ${item.sourceName || ""}`);
}

async function backfillMissingThumbnails(result: IngestResult) {
  const missing = listArticles()
    .filter((article) => !clearThumbnail(article.thumbnail))
    .slice(0, 16);
  if (!missing.length) return;
  const enriched = await enrichStories(
    missing.map((article) => ({
      title: article.title,
      url: article.sourceUrl,
      description: article.excerpt,
      sourceName: article.sourceName,
      thumbnail: article.thumbnail ? { src: article.thumbnail } : undefined,
      discovery: "publisher-rss" as const,
    })),
  );
  let filled = 0;
  for (const [index, article] of missing.entries()) {
    const image = enriched[index]?.thumbnail?.src || "";
    const url = enriched[index]?.url || article.sourceUrl;
    if (!image && url === article.sourceUrl) continue;
    await updateArticle(article.slug, {
      thumbnail: image || article.thumbnail,
      sourceUrl: url,
    });
    if (image) filled += 1;
  }
  result.notes.push(`Backfilled pictures on ${filled} existing stories`);
}

async function publishItems(
  items: DiscoveredNewsItem[],
  categories: string[],
  result: IngestResult,
  seen: { title: string; sourceUrl: string; slug: string }[],
  maxPublish: number,
) {
  const pool = [...items]
    .sort((a, b) => newsTimestamp(b) - newsTimestamp(a))
    .filter((item) => isFreshEnough(item, 48));
  const candidates = pool.length ? pool : [...items];

  for (let index = 0; index < candidates.length; index += 1) {
    const item = candidates[index];
    if (result.published >= maxPublish) break;
    if (articleExistsBySource(item.url) || storyAlreadyCovered(item.title, item.url, seen)) {
      result.skipped += 1;
      continue;
    }
    if (isCelebrityGossip(item.title, item.description || "")) {
      result.skipped += 1;
      continue;
    }
    if (isNonNewsContent(item.title, item.description || "")) {
      result.skipped += 1;
      continue;
    }
    if (titleLooksTruncated(cleanHeadline(item.title))) {
      result.skipped += 1;
      continue;
    }
    if (
      isRelatedHeadlineDump(item.description || "") ||
      (item.extra_snippets || []).some((snippet) => isRelatedHeadlineDump(snippet))
    ) {
      result.skipped += 1;
      continue;
    }
    if (
      !hasEnoughSourceText([
        item.description,
        ...(item.extra_snippets || []),
        ...(item.facts || []),
      ])
    ) {
      result.skipped += 1;
      continue;
    }
    try {
      const category = categories[index] || item.categoryHint || "world";
      const region = itemRegion(item);
      const facts = await extractFacts(item);
      const draft = await writeArticleFromNews({ ...item, facts }, category, region);
      if (storyAlreadyCovered(draft.title, item.url, seen, draft.slug || slugify(draft.title))) {
        result.skipped += 1;
        continue;
      }
      const slug = uniqueSlug(draft.slug || slugify(draft.title));
      const saved = await saveArticle({ ...draft, slug, region });
      seen.push({ title: saved.title, sourceUrl: saved.sourceUrl, slug: saved.slug });
      result.published += 1;
      result.slugs.push(saved.slug);
      void notifySearchEngines([saved.slug]);
    } catch (error) {
      if (error instanceof SkipStoryError) {
        result.skipped += 1;
        continue;
      }
      result.errors.push(error instanceof Error ? error.message : "Could not save story");
    }
  }
}

async function classifyInBatches(items: DiscoveredNewsItem[]) {
  const categories: string[] = [];
  for (let index = 0; index < items.length; index += 20) {
    const batch = items.slice(index, index + 20);
    categories.push(...(await classifyNewsItems(batch)));
  }
  return categories;
}

let ingestInFlight: Promise<IngestResult> | null = null;

export async function ingestNews(options: IngestOptions = {}): Promise<IngestResult> {
  if (keepModeEnabled()) {
    return {
      fetched: 0,
      published: 0,
      skipped: 0,
      errors: [],
      slugs: [],
      discovery: { googleNews: 0, publisherRss: 0, gdelt: 0, clusters: 0 },
      notes: ["Keep-mode: publishing stopped; only GSC keeper stories stay live"],
    };
  }
  if (ingestInFlight) return ingestInFlight;
  ingestInFlight = runIngest(options).finally(() => {
    ingestInFlight = null;
  });
  return ingestInFlight;
}

async function runIngest(options: IngestOptions = {}): Promise<IngestResult> {
  await ensureArticles(true);
  const maxPublish = Math.max(
    1,
    options.maxPublish ??
      options.limitPerCategory ??
      Number(process.env.INGEST_MAX || 80),
  );
  const result: IngestResult = {
    fetched: 0,
    published: 0,
    skipped: 0,
    errors: [],
    slugs: [],
    discovery: { googleNews: 0, publisherRss: 0, gdelt: 0, clusters: 0 },
    notes: [],
  };
  const seen: { title: string; sourceUrl: string; slug: string }[] = [];

  const discovered = await discoverStories({ categories: options.categories });
  result.errors.push(...discovered.errors);
  result.notes.push(...discovered.notes);
  result.fetched = discovered.items.length;
  result.discovery.googleNews = discovered.counts["google-rss"];
  result.discovery.publisherRss = discovered.counts["publisher-rss"];
  result.discovery.gdelt = discovered.counts.gdelt;


  const clustered = await clusterNewsItems(discovered.items);
  result.discovery.clusters = clustered.length;
  result.notes.push(`Unique stories after clustering: ${clustered.length}`);

  const wanted = clustered.filter((item) => {
    if (options.categories?.length) {
      return !item.categoryHint || options.categories.includes(item.categoryHint);
    }
    return true;
  });

  const toPublish = wanted.slice(0, Math.max(maxPublish * 2, maxPublish));
  const enriched = await enrichStories(toPublish);
  result.notes.push(
    `Pictures resolved on ${enriched.filter((item) => item.thumbnail?.src).length}/${enriched.length} candidates`,
  );

  const categories = await classifyInBatches(enriched);
  await publishItems(enriched, categories, result, seen, maxPublish);
  if (!process.env.VERCEL) await backfillMissingThumbnails(result);
  return result;
}
