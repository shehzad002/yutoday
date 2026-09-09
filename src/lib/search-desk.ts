import { inferCategoryFallback, writeArticleFromNews } from "./ai";
import { discoverQueryNews } from "./google-news";
import { keepModeEnabled } from "./keep-pages";
import { notifySearchEngines } from "./notify-index";
import { inferRegion, regionFromCountry } from "./regions";
import {
  articleExistsBySource,
  ensureArticles,
  searchNews,
  storyAlreadyCovered,
  uniqueSlug,
  saveArticle,
} from "./store";
import { enrichStories } from "./thumbnail";
import { slugify } from "./utils";
import { v2AutoPublishEnabled } from "./v2/config";

const recentLookups = new Map<string, number>();
const locks = new Map<string, Promise<{ published: number }>>();

function normalizeQuery(query: string) {
  return query.trim().replace(/\s+/g, " ").slice(0, 80);
}

export async function fulfillSearchQuery(query: string) {
  const cleaned = normalizeQuery(query);
  await ensureArticles();
  const existing = searchNews(cleaned);
  if (cleaned.length < 4) return { ...existing, published: 0, lookedUp: false };

  // Keep-mode / V2: never publish via search desk until controlled publishing is authorized.
  if (keepModeEnabled() || !v2AutoPublishEnabled()) {
    return { ...existing, published: 0, lookedUp: false };
  }

  if (existing.matches.length >= 2) {
    return { ...existing, published: 0, lookedUp: false };
  }

  const key = cleaned.toLowerCase();
  const last = recentLookups.get(key);
  if (last && Date.now() - last < 30 * 60_000) {
    return { ...existing, published: 0, lookedUp: true };
  }

  const pending = locks.get(key);
  if (pending) {
    await pending;
    await ensureArticles();
    return { ...searchNews(cleaned), published: 0, lookedUp: true };
  }

  const work = runLookup(cleaned, key);
  locks.set(key, work);
  try {
    const published = (await work).published;
    await ensureArticles(true);
    return { ...searchNews(cleaned), published, lookedUp: true };
  } finally {
    locks.delete(key);
  }
}

async function runLookup(query: string, key: string) {
  recentLookups.set(key, Date.now());
  const found = (await discoverQueryNews(query)).slice(0, 6);
  if (!found.length) return { published: 0 };

  const enriched = await enrichStories(found.slice(0, 4));
  let published = 0;
  const seen: { title: string; sourceUrl: string; slug: string }[] = [];
  const maxPublish = 2;

  for (const item of enriched) {
    if (published >= maxPublish) break;
    if (articleExistsBySource(item.url) || storyAlreadyCovered(item.title, item.url, seen)) continue;
    try {
      const category = inferCategoryFallback(item);
      const region = item.country
        ? regionFromCountry(item.country)
        : inferRegion(`${item.title} ${item.description || ""}`);
      const draft = await writeArticleFromNews(item, category, region);
      if (storyAlreadyCovered(draft.title, item.url, seen, draft.slug || slugify(draft.title))) {
        continue;
      }
      const slug = uniqueSlug(draft.slug || slugify(draft.title));
      const saved = await saveArticle({ ...draft, slug, region, onDemand: true });
      seen.push({ title: saved.title, sourceUrl: saved.sourceUrl, slug: saved.slug });
      published += 1;
    } catch (error) {
      console.error("[search-desk] publish failed", error);
    }
  }

  if (seen.length) {
    void notifySearchEngines(seen.map((item) => item.slug));
  }
  return { published };
}
