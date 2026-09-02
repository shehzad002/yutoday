import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "fs";
import path from "path";
import { inferRegion } from "./regions";
import type { Article } from "./types";
import { articlePlainText, estimateReadMinutes, hashString, postedAt } from "./utils";

const BUNDLE_ARTICLES = path.join(process.cwd(), "content", "articles");
const LIVE_ARTICLES = process.env.VERCEL
  ? path.join("/tmp", "yutoday-articles")
  : BUNDLE_ARTICLES;
const VIEWS_PATH = process.env.VERCEL
  ? path.join("/tmp", "yutoday-views.json")
  : path.join(process.cwd(), "data", "views.json");

let articleCache: { files: string; articles: Article[] } | null = null;

function ensureDirs() {
  mkdirSync(LIVE_ARTICLES, { recursive: true });
  mkdirSync(path.dirname(VIEWS_PATH), { recursive: true });
}

function articleFiles() {
  const paths = new Map<string, string>();
  for (const dir of LIVE_ARTICLES === BUNDLE_ARTICLES
    ? [BUNDLE_ARTICLES]
    : [BUNDLE_ARTICLES, LIVE_ARTICLES]) {
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".json"))) {
      paths.set(file, path.join(dir, file));
    }
  }
  return [...paths.entries()];
}

function fileSignature() {
  return articleFiles()
    .map(([file, full]) => `${file}:${full}`)
    .sort()
    .join("|");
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

function withViews(articles: Article[]) {
  const views = readViews();
  return articles.map((article) => ({
    ...article,
    views: views[article.slug] ?? 0,
  }));
}

export function listLatestArticles(maxHours = 36): Article[] {
  const cutoff = Date.now() - maxHours * 3_600_000;
  const latest = listArticles().filter((article) => {
    const stamp = new Date(postedAt(article)).getTime();
    return Number.isFinite(stamp) && stamp >= cutoff;
  });
  return latest.length ? latest : listArticles().slice(0, 12);
}

export function listArticles(): Article[] {
  ensureDirs();
  const files = articleFiles();

  if (files.length === 0) return [];

  const signature = fileSignature();
  if (articleCache && articleCache.files === signature) {
    return withViews(articleCache.articles);
  }

  const articles = files
    .map(([, filePath]) => {
      const raw = readFileSync(filePath, "utf8");
      const article = JSON.parse(raw) as Article;
      return {
        ...article,
        region:
          article.region ||
          inferRegion(`${article.title} ${article.excerpt} ${article.category}`),
      };
    })
    .sort((a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime());

  articleCache = { files: signature, articles };
  return withViews(articles);
}

export function getArticle(slug: string) {
  return listArticles().find((article) => article.slug === slug);
}

export function getArticlesByCategory(slug: string) {
  return listArticles().filter((article) => article.category === slug);
}

export function getArticlesByRegion(slug: string) {
  return listArticles().filter((article) => article.region === slug);
}

export function toFeedArticle(article: Article) {
  return {
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    category: article.category,
    region: article.region,
    thumbnail: article.thumbnail,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    views: article.views,
    readTimeMinutes: estimateReadMinutes(articlePlainText(article)),
  };
}

export function getArticlesByTag(tag: string) {
  return listArticles().filter((article) => article.tags.includes(tag));
}

export function searchArticles(query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return listArticles().filter((article) => {
    const haystack = [
      article.title,
      article.excerpt,
      article.lead,
      article.category,
      ...article.tags,
      ...article.keywords,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}

export function getTrending(limit = 12) {
  return [...listArticles()]
    .sort((a, b) => {
      const recencyA = Date.now() - new Date(postedAt(a)).getTime();
      const recencyB = Date.now() - new Date(postedAt(b)).getTime();
      const scoreA = a.views / 100 + 1 / (1 + recencyA / 36e5);
      const scoreB = b.views / 100 + 1 / (1 + recencyB / 36e5);
      return scoreB - scoreA;
    })
    .slice(0, limit);
}

export function getRelated(article: Article, limit = 10) {
  return listArticles()
    .filter((candidate) => candidate.slug !== article.slug)
    .sort((a, b) => {
      const score = (item: Article) => {
        let value = item.category === article.category ? 5 : 0;
        value += item.tags.filter((tag) => article.tags.includes(tag)).length * 2;
        return value + item.views / 10000;
      };
      return score(b) - score(a);
    })
    .slice(0, limit);
}

export function articleExistsBySource(sourceUrl: string) {
  return listArticles().some((article) => article.sourceUrl === sourceUrl);
}

export function articleExistsBySlug(slug: string) {
  return listArticles().some((article) => article.slug === slug);
}

export function saveArticle(article: Omit<Article, "id" | "views"> & Partial<Pick<Article, "id" | "views">>) {
  ensureDirs();
  const full: Article = {
    id: article.id || `${Date.now()}-${hashString(article.slug)}`,
    ...article,
    views: 0,
  };
  writeJsonAtomic(path.join(LIVE_ARTICLES, `${full.slug}.json`), full);
  articleCache = null;
  return full;
}

export function incrementViews(slug: string) {
  ensureDirs();
  const views = readViews();
  views[slug] = (views[slug] ?? 0) + 1;
  writeJsonAtomic(VIEWS_PATH, views);
  return views[slug];
}

export function uniqueSlug(base: string) {
  if (!articleExistsBySlug(base)) return base;
  let index = 2;
  while (articleExistsBySlug(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}
