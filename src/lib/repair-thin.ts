import { cleanSourceName, isNonNewsContent, isShallowBriefing } from "./story-quality";
import {
  fetchRemoteCatalog,
  fetchRemoteFeed,
  newsApiEnabled,
  postRemoteArticle,
  restoreAllPublicRemote,
} from "./remote-catalog";
import { getArticle } from "./store";
import { unwrapGoogleNewsUrl } from "./thumbnail";
import type { Article } from "./types";
import { displayLead, displaySections } from "./display-article";
import {
  applySourceBriefing,
  briefingFromSourceUrl,
  isThinArticle,
  repairKnownBriefing,
} from "./source-article";

export type RepairResult = {
  checked: number;
  repaired: number;
  demoted: number;
  restored: number;
  skipped: number;
  failed: string[];
  slugs: string[];
};

/** True when the page can show *something* useful — keep the bar low so stories stay online. */
export function articleHasReadableBody(
  article: Pick<Article, "title" | "lead" | "excerpt" | "sections">,
) {
  const sections = displaySections(article as Article);
  const lead = displayLead(article as Article);
  if (lead.length >= 40) return true;
  if (sections.some((section) => (section.body || "").length >= 40)) return true;
  const raw = [article.lead, article.excerpt, ...(article.sections || []).map((s) => s.body)]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return raw.length >= 80;
}

/** Only hide quizzes / true empties — never bury a stored story that still has copy. */
export function shouldHideArticle(article: Article) {
  if (isNonNewsContent(article.title, `${article.lead} ${article.excerpt}`)) return true;
  if (!article.title?.trim()) return true;
  return false;
}

/** @deprecated use shouldHideArticle — kept for older imports */
export function shouldDemoteArticle(article: Article) {
  return shouldHideArticle(article) && !articleHasReadableBody(article);
}

async function googleNewsAlternates(title: string) {
  const query = title
    .replace(/[^\w\s'-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .slice(0, 8)
    .join(" ");
  if (!query) return [] as { title: string; url: string; sourceName: string }[];
  try {
    const endpoint = new URL("https://news.google.com/rss/search");
    endpoint.searchParams.set("q", query);
    endpoint.searchParams.set("hl", "en-US");
    endpoint.searchParams.set("gl", "US");
    endpoint.searchParams.set("ceid", "US:en");
    const response = await fetch(endpoint, {
      headers: { Accept: "application/rss+xml,application/xml,text/xml,*/*" },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (!response.ok) return [];
    const xml = await response.text();
    const items = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
    const out: { title: string; url: string; sourceName: string }[] = [];
    for (const item of items.slice(0, 8)) {
      const link = item.match(/<link>([^<]+)<\/link>/i)?.[1] || "";
      const sourceName = item.match(/<source[^>]*>([^<]+)<\/source>/i)?.[1] || "";
      const itemTitle = (item.match(/<title>([^<]+)<\/title>/i)?.[1] || "").replace(/ - [^-]+$/, "");
      if (!link || /bloomberg\.com|wsj\.com|ft\.com/i.test(sourceName)) continue;
      out.push({ title: itemTitle, url: link, sourceName });
    }
    return out;
  } catch {
    return [];
  }
}

async function draftForArticle(article: Article) {
  const primary = await briefingFromSourceUrl({
    title: article.title,
    url: article.sourceUrl,
    sourceName: article.sourceName,
    category: article.category,
    description: article.excerpt,
  });
  if (primary && articleHasReadableBody(primary)) return primary;

  const alts = await googleNewsAlternates(article.title);
  for (const alt of alts.slice(0, 4)) {
    const url = (await unwrapGoogleNewsUrl(alt.url)) || alt.url;
    const draft = await briefingFromSourceUrl({
      title: article.title,
      url,
      sourceName: alt.sourceName || article.sourceName,
      category: article.category,
      description: article.excerpt,
    });
    if (draft && articleHasReadableBody(draft)) {
      draft.sourceName = cleanSourceName(article.sourceName, article.sourceUrl) || draft.sourceName;
      return draft;
    }
  }
  return primary;
}

async function restorePublic(article: Article) {
  const next: Article = {
    ...article,
    onDemand: false,
    updatedAt: new Date().toISOString(),
  };
  await postRemoteArticle(next);
  return next;
}

export async function repairArticle(article: Article, opts: { force?: boolean } = {}) {
  if (!newsApiEnabled()) return null;

  if (isNonNewsContent(article.title, `${article.lead} ${article.excerpt}`)) {
    const next: Article = { ...article, onDemand: true, updatedAt: new Date().toISOString() };
    await postRemoteArticle(next);
    return next;
  }

  const known = repairKnownBriefing(article);
  if (known && articleHasReadableBody(known)) {
    known.onDemand = false;
    await postRemoteArticle(known);
    return known;
  }

  if (article.onDemand && articleHasReadableBody(article) && !opts.force) {
    return restorePublic(article);
  }

  const shallow = isShallowBriefing([
    article.lead,
    article.excerpt,
    ...(article.sections || []).map((s) => s.body),
  ]);
  if (!opts.force && !isThinArticle(article) && !shallow) {
    if (article.onDemand) return restorePublic(article);
    return null;
  }

  const draft = await draftForArticle(article);
  if (draft) {
    const next = applySourceBriefing(article, draft);
    next.sourceName = cleanSourceName(article.sourceName, article.sourceUrl) || next.sourceName;
    next.onDemand = false;
    if (articleHasReadableBody(next)) {
      await postRemoteArticle(next);
      return next;
    }
  }

  if (article.onDemand) return restorePublic(article);
  return null;
}

/** Bring every catalog story back to public visibility (recovery after over-demotion). */
export async function restoreDemotedArticles(opts: { limit?: number } = {}): Promise<RepairResult> {
  const limit = Math.max(1, Math.min(2000, opts.limit || 500));
  const result: RepairResult = {
    checked: 0,
    repaired: 0,
    demoted: 0,
    restored: 0,
    skipped: 0,
    failed: [],
    slugs: [],
  };
  if (!newsApiEnabled()) {
    result.failed.push("NEWS_API not configured");
    return result;
  }

  try {
    const bulk = await restoreAllPublicRemote();
    if (bulk.supported) {
      result.restored = bulk.restored;
      result.checked = bulk.restored;
      return result;
    }
  } catch (error) {
    result.failed.push(
      `bulk: ${error instanceof Error ? error.message : "restore-public failed"}`,
    );
  }

  // Fast path: flip visibility only — do not scrape/rewrite during mass recovery.
  const catalog = await fetchRemoteCatalog();
  const demoted = catalog.filter((entry) => entry.onDemand);
  const targets = demoted
    .filter((entry) => !isNonNewsContent(entry.title, `${entry.lead || ""} ${entry.excerpt || ""}`))
    .slice(0, limit);

  const concurrency = 8;
  for (let i = 0; i < targets.length; i += concurrency) {
    const chunk = targets.slice(i, i + concurrency);
    const outcomes = await Promise.all(
      chunk.map(async (entry) => {
        try {
          const article = await getArticle(entry.slug);
          if (!article?.onDemand) return { kind: "skipped" as const, slug: entry.slug };
          await restorePublic(article);
          return { kind: "restored" as const, slug: article.slug };
        } catch (error) {
          return {
            kind: "failed" as const,
            slug: entry.slug,
            message: error instanceof Error ? error.message : "restore failed",
          };
        }
      }),
    );
    for (const outcome of outcomes) {
      result.checked += 1;
      if (outcome.kind === "restored") {
        result.restored += 1;
        result.slugs.push(outcome.slug);
      } else if (outcome.kind === "skipped") {
        result.skipped += 1;
      } else {
        result.failed.push(`${outcome.slug}: ${outcome.message}`);
      }
    }
  }
  return result;
}

export async function repairThinArticles(opts: { limit?: number; page?: number } = {}): Promise<RepairResult> {
  const limit = Math.max(1, Math.min(40, opts.limit || 20));
  const result: RepairResult = {
    checked: 0,
    repaired: 0,
    demoted: 0,
    restored: 0,
    skipped: 0,
    failed: [],
    slugs: [],
  };
  if (!newsApiEnabled()) {
    result.failed.push("NEWS_API not configured");
    return result;
  }

  const feed = await fetchRemoteFeed({ page: opts.page || 1, limit: Math.max(limit * 3, 36) });
  const catalog = feed?.articles?.length
    ? feed.articles
    : (await fetchRemoteCatalog()).slice(0, Math.max(limit * 3, 36));

  for (const entry of catalog) {
    if (result.repaired + result.restored >= limit) break;
    result.checked += 1;
    try {
      const article = await getArticle(entry.slug);
      if (!article) {
        result.skipped += 1;
        continue;
      }
      const before = article.onDemand;
      const next = await repairArticle(article);
      if (!next) {
        result.skipped += 1;
        continue;
      }
      if (before && !next.onDemand) result.restored += 1;
      else if (!next.onDemand) result.repaired += 1;
      else {
        result.skipped += 1;
        continue;
      }
      result.slugs.push(next.slug);
    } catch (error) {
      result.failed.push(`${entry.slug}: ${error instanceof Error ? error.message : "repair failed"}`);
    }
  }

  return result;
}
