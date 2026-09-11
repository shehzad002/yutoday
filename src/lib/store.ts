import { get, list, put } from "@vercel/blob";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "fs";
import path from "path";
import { collapseNearDuplicates, canonicalizeUrl, isNearDuplicateStory } from "./dedupe";
import { clearThumbnail } from "./media";
import {
  getArticleFromPg,
  listArticlesFromPg,
  upsertEstablishedArticle,
  withdrawArticleFromPg,
  withPg,
} from "./pg";
import { PAGE_SIZE, paginateItems } from "./pagination";
import type { FeedItem } from "./pg";
import {
  fetchRemoteArticle,
  fetchRemoteCatalog,
  fetchRemoteFeed,
  newsApiEnabled,
  postRemoteArticle,
  withdrawRemoteArticle,
} from "./remote-catalog";
import {
  datedSlug,
  isKeptNewsSlug,
  isProtectedKeeper,
  isPublicArticleSlug,
  keepModeEnabled,
} from "./keep-pages";
import { canPublishAnother, recordPublishAttempt } from "./v2/rate-limit";
import { inferRegion, looksLikeMeStory, looksLikeUkStory } from "./regions";
import { rankSearch } from "./search";
import type { Article, ArticleSection } from "./types";
import { repairKnownBriefing } from "./source-article";
import { isCelebrityGossip, isNonNewsContent } from "./story-quality";
import {
  articlePlainText,
  cleanHeadline,
  cleanNewsText,
  estimateReadMinutes,
  hashString,
  slugify,
  isGenericBriefing,
  isRelatedHeadlineDump,
  postedAt,
} from "./utils";

const BUNDLE_ARTICLES = path.join(process.cwd(), "content", "articles");
const LIVE_ARTICLES = process.env.VERCEL
  ? path.join("/tmp", "yutoday-articles")
  : BUNDLE_ARTICLES;
const VIEWS_PATH = process.env.VERCEL
  ? path.join("/tmp", "yutoday-views.json")
  : path.join(process.cwd(), "data", "views.json");
const BLOB_PREFIX = "articles/";
const CATALOG_BLOB = "catalog.json";
const CATALOG_TTL_MS = 180_000;

function blobTimeoutMs() {
  return process.env.VERCEL ? 12_000 : 2_500;
}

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

let catalogCache: CatalogEntry[] | null = null;
let catalogLoadedAt = 0;
let catalogLock: Promise<void> | null = null;
let fullArticleCache = new Map<string, Article>();

function ensureDirs() {
  mkdirSync(LIVE_ARTICLES, { recursive: true });
  mkdirSync(path.dirname(VIEWS_PATH), { recursive: true });
}

function blobEnabled() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function blobReadEnabled() {
  return Boolean(process.env.VERCEL) && blobEnabled();
}

function pgEnabled() {
  return Boolean(process.env.DATABASE_URL);
}

async function withTimeout<T>(work: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("blob timeout")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function blobPathname(slug: string) {
  return `${BLOB_PREFIX}${slug}.json`;
}

async function streamToText(stream: ReadableStream<Uint8Array>) {
  return new Response(stream).text();
}

function readViews() {
  if (!existsSync(VIEWS_PATH)) return {} as Record<string, number>;
  try {
    return JSON.parse(readFileSync(VIEWS_PATH, "utf8")) as Record<string, number>;
  } catch {
    return {};
  }
}

function writeJsonAtomic(filePath: string, value: unknown) {
  const tmp = `${filePath}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2));
  renameSync(tmp, filePath);
}

function sanitizeCatalogEntry(entry: CatalogEntry): CatalogEntry {
  return {
    ...entry,
    title: cleanHeadline(entry.title),
    seoTitle: cleanHeadline(entry.seoTitle || entry.title),
    metaDescription: cleanNewsText(entry.metaDescription || entry.excerpt),
    excerpt: cleanNewsText(entry.excerpt),
    lead: cleanNewsText(entry.lead || entry.excerpt),
  };
}

function articleToCatalog(article: Article): CatalogEntry {
  return {
    slug: article.slug,
    title: cleanHeadline(article.title),
    seoTitle: cleanHeadline(article.seoTitle || article.title),
    metaDescription: cleanNewsText(article.metaDescription || article.excerpt),
    excerpt: cleanNewsText(article.excerpt),
    lead: cleanNewsText(article.lead || article.excerpt),
    category: article.category,
    region:
      article.region ||
      inferRegion(`${article.title} ${article.excerpt} ${article.category}`),
    tags: article.tags || [],
    keywords: article.keywords || [],
    thumbnail: article.thumbnail || "",
    sourceUrl: article.sourceUrl,
    sourceName: article.sourceName || "",
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt || article.publishedAt,
    readTimeMinutes:
      article.readTimeMinutes || estimateReadMinutes(articlePlainText(article)),
    views: article.views || 0,
    onDemand: Boolean(article.onDemand),
  };
}

function catalogToArticle(entry: CatalogEntry): Article {
  return {
    id: entry.slug,
    slug: entry.slug,
    title: cleanHeadline(entry.title),
    seoTitle: cleanHeadline(entry.seoTitle || entry.title),
    metaDescription: cleanNewsText(entry.metaDescription || entry.excerpt),
    excerpt: cleanNewsText(entry.excerpt),
    lead: cleanNewsText(entry.lead || entry.excerpt),
    sections: [],
    keyTakeaways: [],
    faq: [],
    whatNext: "",
    category: entry.category,
    region: entry.region,
    tags: entry.tags || [],
    keywords: entry.keywords || [],
    thumbnail: entry.thumbnail || "",
    images: [],
    sourceUrl: entry.sourceUrl,
    sourceName: entry.sourceName || "",
    publishedAt: entry.publishedAt,
    updatedAt: entry.updatedAt || entry.publishedAt,
    readTimeMinutes: entry.readTimeMinutes || 1,
    views: entry.views || 0,
    onDemand: Boolean(entry.onDemand),
    writtenBy: "desk",
  };
}

function sanitizeArticle(article: Article): Article {
  return {
    ...article,
    images: (article.images || []).map((src) => clearThumbnail(src)).filter(Boolean),
    title: cleanHeadline(article.title),
    seoTitle: cleanHeadline(article.seoTitle || article.title),
    metaDescription: cleanNewsText(article.metaDescription || article.excerpt),
    excerpt: cleanNewsText(article.excerpt),
    lead: cleanNewsText(article.lead || article.excerpt),
    sections: (article.sections || []).map((section) => ({
      heading: cleanNewsText(section.heading),
      body: cleanNewsText(section.body),
    })),
    keyTakeaways: (article.keyTakeaways || []).map((item) => cleanNewsText(item)),
    faq: (article.faq || []).map((item) => ({
      question: cleanNewsText(item.question),
      answer: cleanNewsText(item.answer),
    })),
    whatNext: cleanNewsText(article.whatNext || ""),
    region:
      article.region ||
      inferRegion(`${article.title} ${article.excerpt} ${article.category}`),
  };
}

function readArticleFile(filePath: string): Article | null {
  try {
    return sanitizeArticle(JSON.parse(readFileSync(filePath, "utf8")) as Article);
  } catch {
    return null;
  }
}

function buildCatalogFromDisk(): CatalogEntry[] {
  ensureDirs();
  const paths = new Map<string, string>();
  for (const dir of LIVE_ARTICLES === BUNDLE_ARTICLES
    ? [BUNDLE_ARTICLES]
    : [BUNDLE_ARTICLES, LIVE_ARTICLES]) {
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".json"))) {
      paths.set(file, path.join(dir, file));
    }
  }
  const views = readViews();
  return [...paths.values()]
    .map((filePath) => {
      const article = readArticleFile(filePath);
      if (!article) return null;
      const entry = articleToCatalog(article);
      entry.views = views[article.slug] ?? entry.views ?? 0;
      return entry;
    })
    .filter((entry): entry is CatalogEntry => Boolean(entry))
    .sort((a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime());
}

async function persistCatalog(entries: CatalogEntry[], opts?: { allowShrink?: boolean }) {
  if (!blobEnabled()) return;
  // Never wipe a populated Blob catalog with an empty fallback from disk.
  if (!entries.length) {
    console.warn("[articles] skip persisting empty catalog");
    return;
  }
  if (!opts?.allowShrink && blobReadEnabled()) {
    try {
      const existing = await withTimeout(
        get(CATALOG_BLOB, { access: "private", useCache: false }),
        blobTimeoutMs(),
      );
      if (existing?.statusCode === 200) {
        const prior = JSON.parse(await streamToText(existing.stream)) as CatalogEntry[];
        if (Array.isArray(prior) && prior.length > entries.length + 5) {
          console.warn(
            `[articles] skip persisting smaller catalog (${entries.length} < ${prior.length})`,
          );
          return;
        }
      }
    } catch (error) {
      console.warn("[articles] skip persisting catalog; could not compare with blob", error);
      return;
    }
  }
  await put(CATALOG_BLOB, JSON.stringify(entries), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 30,
  });
}

async function listArticleBlobs() {
  const blobs: Awaited<ReturnType<typeof list>>["blobs"] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: BLOB_PREFIX, cursor, limit: 1000 });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return blobs;
}

async function rebuildCatalogFromBlob() {
  if (!blobEnabled()) {
    catalogCache = buildCatalogFromDisk();
    catalogLoadedAt = Date.now();
    return;
  }
  ensureDirs();
  const blobs = await listArticleBlobs();
  const entries: CatalogEntry[] = [];
  for (let index = 0; index < blobs.length; index += 12) {
    const batch = blobs.slice(index, index + 12);
    const parsed = await Promise.all(
      batch.map(async (blob) => {
        const file = blob.pathname.split("/").pop();
        if (!file?.endsWith(".json")) return null;
        const result = await get(blob.pathname, { access: "private" });
        if (!result || result.statusCode !== 200) return null;
        const text = await streamToText(result.stream);
        writeFileSync(path.join(LIVE_ARTICLES, file), text);
        const article = JSON.parse(text) as Article;
        return articleToCatalog(article);
      }),
    );
    for (const entry of parsed) if (entry) entries.push(entry);
  }
  const views = readViews();
  const bySlug = new Map<string, CatalogEntry>();
  for (const entry of entries) {
    entry.views = views[entry.slug] ?? entry.views ?? 0;
    bySlug.set(entry.slug, entry);
  }
  catalogCache = [...bySlug.values()].sort(
    (a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime(),
  );
  catalogLoadedAt = Date.now();
  await persistCatalog(catalogCache, { allowShrink: true });
}

async function loadCatalog(force = false) {
  if (newsApiEnabled()) {
    if (!force && catalogCache && Date.now() - catalogLoadedAt < CATALOG_TTL_MS) return;
    const articles = await fetchRemoteCatalog();
    catalogCache = articles.map(sanitizeCatalogEntry);
    catalogLoadedAt = Date.now();
    return;
  }

  if (pgEnabled()) {
    if (!force && catalogCache && Date.now() - catalogLoadedAt < CATALOG_TTL_MS) return;
    const articles = await withPg((client) => listArticlesFromPg(client));
    catalogCache = articles.map(articleToCatalog);
    catalogLoadedAt = Date.now();
    for (const article of articles) fullArticleCache.set(article.slug, article);
    return;
  }

  if (!blobReadEnabled()) {
    if (!force && catalogCache && Date.now() - catalogLoadedAt < CATALOG_TTL_MS) return;
    catalogCache = buildCatalogFromDisk();
    catalogLoadedAt = Date.now();
    return;
  }

  if (!force && catalogCache && Date.now() - catalogLoadedAt < CATALOG_TTL_MS) return;
  if (catalogLock) {
    await catalogLock;
    if (!force || (catalogLoadedAt && Date.now() - catalogLoadedAt < 2_000)) return;
  }

  catalogLock = (async () => {
    try {
      const result = await withTimeout(
        get(CATALOG_BLOB, {
          access: "private",
          useCache: false,
        }),
        blobTimeoutMs(),
      );
      if (result?.statusCode === 200) {
        const parsed = JSON.parse(await streamToText(result.stream)) as CatalogEntry[];
        if (Array.isArray(parsed) && parsed.length) {
          catalogCache = parsed.map(sanitizeCatalogEntry).sort(
            (a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime(),
          );
          catalogLoadedAt = Date.now();
          return;
        }
      }
    } catch (error) {
      console.error("[articles] catalog load failed", error);
    }

    if (catalogCache?.length) {
      catalogLoadedAt = Date.now();
      return;
    }

    const disk = buildCatalogFromDisk();
    if (disk.length) {
      catalogCache = disk;
      catalogLoadedAt = Date.now();
      return;
    }

    catalogCache = catalogCache || [];
    catalogLoadedAt = 0;
  })()
    .catch((error) => {
      console.error("[articles] catalog ensure failed", error);
      if (!catalogCache) catalogCache = buildCatalogFromDisk();
      catalogLoadedAt = Date.now();
    })
    .finally(() => {
      catalogLock = null;
    });

  await catalogLock;
}

/** Cheap on page views: one catalog.json fetch. */
export async function ensureArticles(force = false) {
  await loadCatalog(force);
}

/** One-time / maintenance: rebuild catalog.json from every article blob. */
export async function rebuildArticleCatalog() {
  await rebuildCatalogFromBlob();
}

function withViews(entries: CatalogEntry[]) {
  const views = readViews();
  return entries.map((entry) => ({
    ...entry,
    views: views[entry.slug] ?? entry.views ?? 0,
  }));
}

export function listArticles(): Article[] {
  const entries = withViews(catalogCache || buildCatalogFromDisk());
  return entries.map(catalogToArticle);
}

function thumbnailKey(url: string) {
  const clean = clearThumbnail(url);
  if (!clean) return "";
  try {
    const parsed = new URL(clean);
    return `${parsed.hostname}${parsed.pathname}`.replace(/=s0-w\d+.*$/i, "");
  } catch {
    return clean;
  }
}

function dropRepeatedThumbs(articles: Article[]) {
  const counts = new Map<string, number>();
  for (const article of articles) {
    const key = thumbnailKey(article.thumbnail);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return articles.map((article) => {
    const key = thumbnailKey(article.thumbnail);
    if (key && (counts.get(key) || 0) >= 3) {
      return { ...article, thumbnail: "" };
    }
    return article;
  });
}

function liveArticles() {
  const articles = listArticles();
  if (!keepModeEnabled()) return articles;
  return articles.filter((article) => isPublicArticleSlug(article.slug, postedAt(article)));
}

/** Homepage, latest, feeds — excludes on-demand archive lookups. */
export function listPublicArticles(): Article[] {
  return dropRepeatedThumbs(collapseNearDuplicates(liveArticles()));
}

/** Search and article lookup — includes on-demand archive briefings. */
export function listSearchableArticles(): Article[] {
  return dropRepeatedThumbs(collapseNearDuplicates(liveArticles()));
}

export function listLatestArticles(maxHours = 36): Article[] {
  const cutoff = Date.now() - maxHours * 3_600_000;
  // Newest-first already; collapse only a small window so pages stay fast.
  const latest = dropRepeatedThumbs(
    collapseNearDuplicates(
      liveArticles()
        .filter((article) => {
          const stamp = new Date(postedAt(article)).getTime();
          return Number.isFinite(stamp) && stamp >= cutoff;
        })
        .slice(0, 80),
    ),
  );
  return latest.length
    ? latest
    : dropRepeatedThumbs(collapseNearDuplicates(liveArticles().slice(0, 40)));
}

function normalizeArticle(article: Article): Article {
  const title = cleanHeadline(article.title);
  const fromSportsUrl = /\/sports?\//i.test(article.sourceUrl || "");
  const category =
    fromSportsUrl && article.category === "world" ? "sports" : article.category || "world";
  return {
    ...article,
    title,
    seoTitle: cleanHeadline(article.seoTitle || title),
    category,
    views: readViews()[article.slug] ?? article.views ?? 0,
    sections: article.sections || [],
    keywords: article.keywords || [],
    tags: (article.tags || []).map((tag) => slugify(tag)).filter(Boolean),
    keyTakeaways: article.keyTakeaways || [],
    faq: article.faq || [],
    images: article.images || [],
    lead: article.lead || article.excerpt || "",
    excerpt: article.excerpt || "",
    whatNext: article.whatNext || "",
  };
}

/** Never fetch external pages on the request path — that was timing out stories to 500. */
function fillThinArticle(article: Article) {
  const withViews = normalizeArticle(article);
  try {
    const known = repairKnownBriefing(withViews);
    if (known) {
      fullArticleCache.set(known.slug, known);
      if (newsApiEnabled()) {
        void postRemoteArticle(known).catch((error) =>
          console.error("[articles] known repair persist failed", known.slug, error),
        );
      }
      return known;
    }
  } catch (error) {
    console.error("[articles] known repair failed", article.slug, error);
  }
  return withViews;
}

/**
 * Whether a story is public depends on when it was published, so it has to be
 * loaded before it can be judged. Withdrawn pages from the old desk resolve to
 * undefined here, which the article route turns into the 404 that tells Google
 * to drop them.
 */
export async function getArticle(slug: string): Promise<Article | undefined> {
  const article = await loadArticle(slug);
  if (!article) return undefined;
  return isPublicArticleSlug(slug, postedAt(article)) ? article : undefined;
}

/** Reads a story from whichever backend has it, public or not. */
export async function loadArticle(slug: string): Promise<Article | undefined> {

  const cached = fullArticleCache.get(slug);
  if (cached) return fillThinArticle({ ...cached, views: readViews()[slug] ?? cached.views ?? 0 });

  if (newsApiEnabled()) {
    const article = await fetchRemoteArticle(slug);
    if (article) {
      fullArticleCache.set(slug, article);
      return fillThinArticle(article);
    }
  }

  if (pgEnabled()) {
    const article = await withPg((client) => getArticleFromPg(client, slug));
    if (article) {
      fullArticleCache.set(slug, article);
      return fillThinArticle(article);
    }
  }

  ensureDirs();
  for (const filePath of [
    path.join(LIVE_ARTICLES, `${slug}.json`),
    path.join(BUNDLE_ARTICLES, `${slug}.json`),
  ]) {
    if (!existsSync(/*turbopackIgnore: true*/ filePath)) continue;
    const article = readArticleFile(filePath);
    if (article) {
      article.views = readViews()[slug] ?? article.views ?? 0;
      fullArticleCache.set(slug, article);
      return fillThinArticle(article);
    }
  }

  if (blobEnabled()) {
    try {
      const result = await get(blobPathname(slug), { access: "private" });
      if (result?.statusCode === 200) {
        const text = await streamToText(result.stream);
        writeFileSync(path.join(LIVE_ARTICLES, `${slug}.json`), text);
        const article = sanitizeArticle(JSON.parse(text) as Article);
        article.views = readViews()[slug] ?? article.views ?? 0;
        fullArticleCache.set(slug, article);
        return fillThinArticle(article);
      }
    } catch (error) {
      console.error("[articles] getArticle blob failed", slug, error);
    }
  }

  return undefined;
}

export function getArticlesByCategory(slug: string) {
  return collapseNearDuplicates(
    liveArticles().filter((article) => article.category === slug),
  );
}

export function getArticlesByRegion(slug: string) {
  return collapseNearDuplicates(
    liveArticles().filter((article) => {
      const text = `${article.title} ${article.excerpt}`;
      if (slug === "united-kingdom") {
        return (
          article.region === "united-kingdom" ||
          (article.region === "europe" && looksLikeUkStory(text))
        );
      }
      if (slug === "middle-east") {
        return article.region === "middle-east" || looksLikeMeStory(text);
      }
      if (slug === "europe") {
        return article.region === "europe" && !looksLikeUkStory(text) && !looksLikeMeStory(text);
      }
      if (slug === "asia" || slug === "africa") {
        return article.region === slug && !looksLikeMeStory(text);
      }
      return article.region === slug;
    }),
  );
}

function isFeedWorthy(article: Article, category?: string) {
  // Feed cards stay lenient. Incomplete full stories are gated on /news/[slug].
  if (isNonNewsContent(article.title, article.excerpt || article.lead || "")) return false;
  if (!category || category === "world") {
    if (isCelebrityGossip(article.title, article.excerpt || "")) return false;
  }
  const excerpt = cleanNewsText(article.excerpt || article.lead || article.title || "");
  if (excerpt.length < 40) return false;
  if (isGenericBriefing(excerpt)) return false;
  if (isRelatedHeadlineDump(excerpt)) return false;
  return true;
}

function feedItemToArticle(item: FeedItem): Article {
  return catalogToArticle({
    slug: item.slug,
    title: item.title,
    seoTitle: item.title,
    metaDescription: item.excerpt,
    excerpt: item.excerpt,
    lead: item.excerpt,
    category: item.category,
    region: item.region,
    tags: [],
    keywords: [],
    thumbnail: item.thumbnail,
    sourceUrl: "",
    sourceName: "",
    publishedAt: item.publishedAt,
    updatedAt: item.updatedAt,
    readTimeMinutes: item.readTimeMinutes,
    views: item.views,
  });
}

export async function getFeedPage(opts: {
  page?: number;
  region?: string;
  category?: string;
  limit?: number;
}) {
  const page = Math.max(1, opts.page || 1);
  const limit = opts.limit || PAGE_SIZE;

  // Keep-mode: keepers plus desk stories published on or after V2_DESK_OPEN_AT.
  if (newsApiEnabled() && keepModeEnabled()) {
    try {
      const catalog = await fetchRemoteCatalog();
      let articles = catalog
        .filter((entry) => isPublicArticleSlug(entry.slug, entry.publishedAt))
        .map(catalogToArticle)
        .filter((article) => isFeedWorthy(article, opts.category));
      if (opts.category) {
        articles = articles.filter((article) => article.category === opts.category);
      }
      if (opts.region) {
        articles = articles.filter((article) => article.region === opts.region);
      }
      articles.sort(
        (a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime(),
      );
      return paginateItems(articles, page, limit);
    } catch (error) {
      console.error("[feed] keep catalog failed", error);
    }
  }

  if (newsApiEnabled()) {
    try {
      // Over-fetch so post-filters never leave sparse/empty pages.
      const fetchLimit = Math.min(48, Math.max(limit * 2, limit + 8));
      const feed = await fetchRemoteFeed({
        page,
        limit: fetchLimit,
        region: opts.region,
        category: opts.category,
      });
      if (feed) {
        const items = feed.articles
          .map(feedItemToArticle)
          .filter((article) => isFeedWorthy(article, opts.category))
          .slice(0, limit);
        return {
          items,
          page: feed.page,
          totalPages: feed.totalPages,
          total: feed.total,
        };
      }
    } catch (error) {
      console.error("[feed] remote failed", error);
    }
  }

  await ensureArticles();
  let articles = listPublicArticles().filter((article) => isFeedWorthy(article, opts.category));
  if (opts.region) {
    articles = getArticlesByRegion(opts.region).filter((article) =>
      isFeedWorthy(article, opts.category),
    );
  }
  if (opts.category) articles = getArticlesByCategory(opts.category);
  return paginateItems(articles, page, limit);
}

export function toFeedArticle(article: Article) {
  return {
    slug: article.slug,
    title: cleanHeadline(article.title),
    excerpt: cleanNewsText(article.excerpt),
    category: article.category,
    region: article.region,
    thumbnail: article.thumbnail,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    views: article.views,
    readTimeMinutes:
      article.readTimeMinutes || estimateReadMinutes(articlePlainText(article)),
  };
}

export function getArticlesByTag(tag: string) {
  const needle = slugify(decodeURIComponent(tag || ""));
  if (!needle) return [];
  return collapseNearDuplicates(
    liveArticles().filter((article) =>
      (article.tags || []).some((item) => slugify(item) === needle),
    ),
  );
}

export function searchArticles(query: string) {
  return rankSearch(listSearchableArticles(), query).matches;
}

export function searchNews(query: string) {
  return rankSearch(listSearchableArticles(), query);
}

export function getTrending(limit = 12) {
  return [...listPublicArticles()]
    .sort((a, b) => {
      const recencyA = Date.now() - new Date(postedAt(a)).getTime();
      const recencyB = Date.now() - new Date(postedAt(b)).getTime();
      // Freshness-first ranking (no view counts in the product UI).
      const scoreA = 1 / (1 + recencyA / 36e5);
      const scoreB = 1 / (1 + recencyB / 36e5);
      return scoreB - scoreA;
    })
    .slice(0, limit);
}

export async function getRelated(article: Article, limit = 10) {
  const fromCatalog = () => {
    if (!catalogCache?.length) return [] as Article[];
    return collapseNearDuplicates(
      listPublicArticles().filter(
        (candidate) =>
          candidate.slug !== article.slug && !isNearDuplicateStory(candidate, article),
      ),
    )
      .sort((a, b) => {
        const score = (item: Article) => {
          let value = item.category === article.category ? 5 : 0;
          value += item.tags.filter((tag) => article.tags.includes(tag)).length * 2;
          if (item.region && item.region === article.region) value += 2;
          const ageHours = Math.max(
            0,
            (Date.now() - new Date(postedAt(item)).getTime()) / 3_600_000,
          );
          value += 1 / (1 + ageHours / 24);
          return value;
        };
        return score(b) - score(a);
      })
      .slice(0, limit);
  };

  const local = fromCatalog();
  if (local.length) return local;

  // Optional remote related — capped so a slow API never stalls the story page.
  if (newsApiEnabled()) {
    try {
      const feed = await Promise.race([
        fetchRemoteFeed({
          category: article.category,
          limit: Math.max(limit + 4, 16),
        }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 900)),
      ]);
      if (feed?.articles.length) {
        return feed.articles
          .filter(
            (item) =>
              item.slug !== article.slug &&
              (!keepModeEnabled() || isKeptNewsSlug(item.slug)),
          )
          .slice(0, limit)
          .map(feedItemToArticle);
      }
    } catch (error) {
      console.error("[related] remote failed", error);
    }
  }

  return [];
}

export function articleExistsBySource(sourceUrl: string) {
  const canonical = canonicalizeUrl(sourceUrl);
  return listArticles().some((article) => canonicalizeUrl(article.sourceUrl) === canonical);
}

export function storyAlreadyCovered(
  title: string,
  sourceUrl: string,
  extra: { title: string; sourceUrl?: string; slug?: string }[] = [],
  slug?: string,
) {
  const candidate = { title, sourceUrl, slug };
  if (extra.some((item) => isNearDuplicateStory(candidate, item))) return true;
  return listArticles().some((article) => isNearDuplicateStory(candidate, article));
}

export function articleExistsBySlug(slug: string) {
  return listArticles().some((article) => article.slug === slug);
}

export async function persistArticleBlob(article: Article) {
  if (!blobEnabled()) return;
  await put(blobPathname(article.slug), JSON.stringify(article, null, 2), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });
}

export async function saveArticle(
  article: Omit<Article, "id" | "views"> & Partial<Pick<Article, "id" | "views">>,
) {
  ensureDirs();
  const full: Article = {
    id: article.id || `${Date.now()}-${hashString(article.slug)}`,
    ...article,
    views: 0,
  };
  writeJsonAtomic(path.join(LIVE_ARTICLES, `${full.slug}.json`), full);
  fullArticleCache.set(full.slug, full);

  const entry = articleToCatalog(full);
  let current = catalogCache || buildCatalogFromDisk();
  if (blobReadEnabled() && current.length < 20) {
    try {
      const result = await withTimeout(
        get(CATALOG_BLOB, { access: "private", useCache: false }),
        blobTimeoutMs(),
      );
      if (result?.statusCode === 200) {
        const parsed = JSON.parse(await streamToText(result.stream)) as CatalogEntry[];
        if (Array.isArray(parsed) && parsed.length > current.length) current = parsed;
      }
    } catch {
      // Keep the in-memory catalog if Blob cannot be merged this round.
    }
  }
  catalogCache = [entry, ...current.filter((item) => item.slug !== full.slug)].sort(
    (a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime(),
  );
  catalogLoadedAt = Date.now();

  if (newsApiEnabled()) {
    await postRemoteArticle(full);
  } else if (pgEnabled()) {
    const ok = await withPg((client) => upsertEstablishedArticle(client, full));
    if (!ok) throw new Error("postgres upsert rejected");
  } else {
    await persistArticleBlob(full);
    await persistCatalog(catalogCache);
  }
  return full;
}

export type AdminPublishInput = {
  title: string;
  seoTitle?: string;
  metaDescription?: string;
  excerpt?: string;
  lead: string;
  sections: ArticleSection[];
  category: string;
  region: string;
  thumbnail?: string;
  images?: string[];
  tags?: string[];
  keywords?: string[];
  sourceUrl: string;
  sourceName?: string;
};

function adminProposedSlug(title: string) {
  const base = slugify(title);
  const suffix = hashString(title).toString(16).padStart(4, "0").slice(-4);
  return `${base}-${suffix}`;
}

/** Write and publish a new story from the admin desk. */
export async function adminPublishArticle(
  input: AdminPublishInput,
): Promise<{ article: Article } | { reason: string }> {
  const title = input.title.trim();
  if (!title) return { reason: "title_required" };
  if (!input.lead.trim()) return { reason: "lead_required" };
  if (!input.sourceUrl.trim()) return { reason: "source_url_required" };

  const baseSlug = adminProposedSlug(title);
  if (isProtectedKeeper(baseSlug)) return { reason: "keeper_slug_collision" };

  const now = new Date().toISOString();
  const slug = datedSlug(baseSlug, now);
  if (isProtectedKeeper(slug)) return { reason: "keeper_slug_collision" };

  const gate = canPublishAnother();
  if (!gate.allowed) {
    return { reason: `rate_limit:${gate.publishedToday}/${gate.limit}` };
  }

  const sections = input.sections.filter((s) => s.heading.trim() && s.body.trim());
  const lead = input.lead.trim();
  const excerpt = (input.excerpt || lead).trim().slice(0, 280);
  const body = articlePlainText({ lead, sections, excerpt, title } as Article);

  const draft: Omit<Article, "id" | "views"> & Partial<Pick<Article, "id" | "views">> = {
    slug,
    title,
    seoTitle: (input.seoTitle || title).trim(),
    metaDescription: (input.metaDescription || excerpt).trim().slice(0, 160),
    excerpt,
    lead,
    sections,
    keyTakeaways: [],
    faq: [],
    whatNext: "",
    category: input.category || "world",
    region: input.region || "united-states",
    tags: input.tags || [],
    keywords: input.keywords || [],
    thumbnail: input.thumbnail || "",
    images: input.images || (input.thumbnail ? [input.thumbnail] : []),
    sourceUrl: input.sourceUrl.trim(),
    sourceName: (input.sourceName || "YuToday").trim(),
    publishedAt: now,
    updatedAt: now,
    readTimeMinutes: estimateReadMinutes(body),
    writtenBy: "desk",
  };

  try {
    const article = await saveArticle(draft);
    recordPublishAttempt(true);
    return { article };
  } catch (error) {
    recordPublishAttempt(false);
    return {
      reason: error instanceof Error ? error.message : "publish_failed",
    };
  }
}

/** Load, merge, and persist — works against the remote API from Vercel admin. */
export async function adminUpdateArticle(
  slug: string,
  patch: Partial<Article>,
): Promise<Article | undefined> {
  const current = await loadArticle(slug);
  if (!current) return undefined;

  const sections = patch.sections ?? current.sections;
  const next: Article = {
    ...current,
    ...patch,
    slug: current.slug,
    id: current.id,
    views: current.views,
    sections,
    tags: patch.tags ?? current.tags,
    keywords: patch.keywords ?? current.keywords,
    keyTakeaways: patch.keyTakeaways ?? current.keyTakeaways,
    faq: patch.faq ?? current.faq,
    images: patch.images ?? current.images,
    updatedAt: new Date().toISOString(),
    readTimeMinutes:
      patch.readTimeMinutes ??
      estimateReadMinutes(articlePlainText({ ...current, ...patch, sections })),
  };

  if (newsApiEnabled()) {
    await postRemoteArticle(next);
  } else if (pgEnabled()) {
    const ok = await withPg((client) => upsertEstablishedArticle(client, next));
    if (!ok) throw new Error("postgres upsert rejected");
  } else {
    writeJsonAtomic(path.join(LIVE_ARTICLES, `${next.slug}.json`), next);
    await persistArticleBlob(next);
  }

  fullArticleCache.set(next.slug, next);
  if (catalogCache) {
    const entry = articleToCatalog(next);
    catalogCache = catalogCache.map((item) => (item.slug === next.slug ? entry : item));
    catalogLoadedAt = Date.now();
  }
  return next;
}

/** Unpublish a story (404 on site). Keeper slugs cannot be withdrawn. */
export async function adminWithdrawArticle(slug: string): Promise<{ ok: boolean; reason?: string }> {
  if (isProtectedKeeper(slug)) {
    return { ok: false, reason: "keeper_protected" };
  }

  if (newsApiEnabled()) {
    const withdrawn = await withdrawRemoteArticle(slug);
    if (!withdrawn) return { ok: false, reason: "not_found" };
  } else if (pgEnabled()) {
    const withdrawn = await withPg((client) => withdrawArticleFromPg(client, slug));
    if (!withdrawn) return { ok: false, reason: "not_found" };
  } else {
    return { ok: false, reason: "no_backend" };
  }

  fullArticleCache.delete(slug);
  if (catalogCache) {
    catalogCache = catalogCache.filter((item) => item.slug !== slug);
    catalogLoadedAt = Date.now();
  }
  try {
    const file = path.join(LIVE_ARTICLES, `${slug}.json`);
    if (existsSync(file)) rmSync(file);
  } catch {
    /* ignore */
  }
  return { ok: true };
}

export async function updateArticle(slug: string, patch: Partial<Article>) {
  const current =
    fullArticleCache.get(slug) ||
    readArticleFile(path.join(LIVE_ARTICLES, `${slug}.json`)) ||
    readArticleFile(path.join(BUNDLE_ARTICLES, `${slug}.json`));
  if (!current) return undefined;
  const next: Article = {
    ...current,
    ...patch,
    slug: current.slug,
    id: current.id,
    views: current.views,
    updatedAt: new Date().toISOString(),
  };
  writeJsonAtomic(path.join(LIVE_ARTICLES, `${next.slug}.json`), next);
  fullArticleCache.set(next.slug, next);
  const entry = articleToCatalog(next);
  const currentCatalog = catalogCache || buildCatalogFromDisk();
  catalogCache = currentCatalog.map((item) => (item.slug === next.slug ? entry : item));
  catalogLoadedAt = Date.now();
  try {
    if (newsApiEnabled()) {
      await postRemoteArticle(next);
    } else if (pgEnabled()) {
      await withPg((client) => upsertEstablishedArticle(client, next));
    } else {
      await persistArticleBlob(next);
      await persistCatalog(catalogCache);
    }
  } catch (error) {
    console.error("[articles] update persist failed", next.slug, error);
  }
  return next;
}

export function incrementViews(slug: string) {
  ensureDirs();
  const views = readViews();
  views[slug] = (views[slug] ?? 0) + 1;
  writeJsonAtomic(VIEWS_PATH, views);
  if (catalogCache) {
    catalogCache = catalogCache.map((entry) =>
      entry.slug === slug ? { ...entry, views: views[slug] } : entry,
    );
  }
  const cached = fullArticleCache.get(slug);
  if (cached) fullArticleCache.set(slug, { ...cached, views: views[slug] });
  return views[slug];
}

export function uniqueSlug(base: string) {
  if (!articleExistsBySlug(base)) return base;
  let index = 2;
  while (articleExistsBySlug(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}
