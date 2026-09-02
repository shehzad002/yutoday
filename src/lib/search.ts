import type { Article } from "./types";
import { postedAt } from "./utils";

const STOP = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "of",
  "to",
  "in",
  "on",
  "for",
  "with",
  "from",
  "as",
  "at",
  "by",
  "is",
  "are",
  "was",
  "were",
  "be",
  "this",
  "that",
  "it",
  "its",
  "news",
  "latest",
  "update",
  "updates",
]);

export function tokenizeQuery(query: string) {
  return query
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !STOP.has(token));
}

function recencyBoost(article: Article) {
  const ageHours = Math.max(0, (Date.now() - new Date(postedAt(article)).getTime()) / 3_600_000);
  if (ageHours < 6) return 8;
  if (ageHours < 24) return 5;
  if (ageHours < 72) return 2;
  return 0;
}

function scoreArticle(article: Article, tokens: string[], raw: string) {
  const title = article.title.toLowerCase();
  const excerpt = `${article.excerpt || ""} ${article.lead || ""}`.toLowerCase();
  const tags = (article.tags || []).join(" ").toLowerCase();
  const keywords = (article.keywords || []).join(" ").toLowerCase();
  const category = (article.category || "").toLowerCase();
  const region = (article.region || "").toLowerCase();
  const haystack = `${title} ${excerpt} ${tags} ${keywords} ${category} ${region}`;

  let score = 0;

  if (raw && title.includes(raw)) score += 40;
  if (raw && haystack.includes(raw)) score += 12;

  for (const token of tokens) {
    if (title.includes(token)) score += 14;
    else if (tags.includes(token) || keywords.includes(token)) score += 9;
    else if (category.includes(token) || region.includes(token)) score += 7;
    else if (excerpt.includes(token)) score += 4;
    else if (haystack.includes(token)) score += 2;
  }

  // Prefer stories that hit more query tokens.
  const hitCount = tokens.filter((token) => haystack.includes(token)).length;
  if (tokens.length) {
    score += (hitCount / tokens.length) * 10;
  }

  score += recencyBoost(article);
  return score;
}

export function rankSearch(articles: Article[], query: string) {
  const raw = query.trim().toLowerCase();
  const tokens = tokenizeQuery(query);
  if (!raw && !tokens.length) {
    return { matches: [] as Article[], related: [] as Article[] };
  }

  const scored = articles
    .map((article) => ({
      article,
      score: scoreArticle(article, tokens.length ? tokens : raw.split(/\s+/).filter(Boolean), raw),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(postedAt(b.article)).getTime() - new Date(postedAt(a.article)).getTime();
    });

  const matchCutoff = tokens.length >= 2 ? 16 : 12;
  const matches = scored.filter((item) => item.score >= matchCutoff).slice(0, 36);
  const matchSlugs = new Set(matches.map((item) => item.article.slug));

  // Related: softer matches + same desks/tags as top hits (YouTube-style "more like this").
  const seedCategories = new Set(matches.slice(0, 5).map((item) => item.article.category));
  const seedTags = new Set(matches.slice(0, 5).flatMap((item) => item.article.tags || []));

  const relatedPool = scored
    .filter((item) => !matchSlugs.has(item.article.slug))
    .map((item) => {
      let bonus = item.score;
      if (seedCategories.has(item.article.category)) bonus += 6;
      bonus += (item.article.tags || []).filter((tag) => seedTags.has(tag)).length * 3;
      return { article: item.article, score: bonus };
    })
    .sort((a, b) => b.score - a.score);

  // If exact matches are thin, still surface related topic stories.
  if (!matches.length && tokens.length) {
    const loose = scored.slice(0, 24).map((item) => item.article);
    return { matches: loose.slice(0, 8), related: loose.slice(8) };
  }

  if (!relatedPool.length && matches.length) {
    const related = articles
      .filter((article) => !matchSlugs.has(article.slug))
      .filter(
        (article) =>
          seedCategories.has(article.category) ||
          (article.tags || []).some((tag) => seedTags.has(tag)),
      )
      .sort(
        (a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime(),
      )
      .slice(0, 24);
    return { matches: matches.map((item) => item.article), related };
  }

  return {
    matches: matches.map((item) => item.article),
    related: relatedPool.slice(0, 24).map((item) => item.article),
  };
}
