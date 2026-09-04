import { get, list, put } from "@vercel/blob";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "fs";
import path from "path";
import { collapseNearDuplicates, canonicalizeUrl, isNearDuplicateStory } from "./dedupe";
import { clearThumbnail } from "./media";
import { inferRegion } from "./regions";
import { rankSearch } from "./search";
import type { Article } from "./types";
import { articlePlainText, cleanHeadline, cleanNewsText, estimateReadMinutes, hashString, postedAt } from "./utils";

const BUNDLE_ARTICLES = path.join(process.cwd(), "content", "articles");
const LIVE_ARTICLES = process.env.VERCEL
  ? path.join("/tmp", "yutoday-articles")
  : BUNDLE_ARTICLES;
const VIEWS_PATH = process.env.VERCEL
  ? path.join("/tmp", "yutoday-views.json")
  : path.join(process.cwd(), "data", "views.json");
const BLOB_PREFIX = "articles/";
const CATALOG_BLOB = "catalog.json";
const CATALOG_TTL_MS = 45_000;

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
  return listArticles().filter((article) => !article.onDemand);
}

/** Homepage, latest, feeds — excludes on-demand archive lookups. */
export function listPublicArticles(): Article[] {
  return dropRepeatedThumbs(collapseNearDuplicates(liveArticles()));
}

/** Search and article lookup — includes on-demand archive briefings. */
export function listSearchableArticles(): Article[] {
  return dropRepeatedThumbs(collapseNearDuplicates(listArticles()));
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

export async function getArticle(slug: string): Promise<Article | undefined> {
  const cached = fullArticleCache.get(slug);
  if (cached) return { ...cached, views: readViews()[slug] ?? cached.views ?? 0 };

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
      return article;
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
        return article;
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
    liveArticles().filter((article) => article.region === slug),
  );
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
  return collapseNearDuplicates(
    liveArticles().filter((article) => article.tags.includes(tag)),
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

export function getRelated(article: Article, limit = 10) {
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

  try {
    await persistArticleBlob(full);
    await persistCatalog(catalogCache);
  } catch (error) {
    console.error("[articles] blob put failed", full.slug, error);
  }
  return full;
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
    await persistArticleBlob(next);
    await persistCatalog(catalogCache);
  } catch (error) {
    console.error("[articles] blob update failed", next.slug, error);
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
