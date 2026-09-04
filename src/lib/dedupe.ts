import { cleanHeadline } from "./utils";

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "amid",
  "after",
  "before",
  "by",
  "for",
  "from",
  "in",
  "into",
  "of",
  "on",
  "over",
  "the",
  "to",
  "up",
  "with",
  "vs",
  "versus",
]);

export function canonicalizeUrl(url: string) {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    parsed.hostname = parsed.hostname.replace(/^www\./, "").toLowerCase();
    for (const key of [...parsed.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|mc_eid|igsh)/i.test(key)) parsed.searchParams.delete(key);
    }
    const query = parsed.searchParams.toString();
    const path = parsed.pathname.replace(/\/+$/, "") || "/";
    return `${parsed.protocol}//${parsed.hostname}${path}${query ? `?${query}` : ""}`;
  } catch {
    return url.trim();
  }
}

export function slugBase(slug: string) {
  return slug.replace(/-\d+$/, "");
}

function stem(word: string) {
  if (word.endsWith("ies") && word.length > 5) return `${word.slice(0, -3)}y`;
  if (word.endsWith("ing") && word.length > 6) return word.slice(0, -3);
  if (word.endsWith("ed") && word.length > 5) return word.slice(0, -2);
  if (word.endsWith("s") && word.length > 4 && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

export function normalizeHeadline(title: string) {
  return cleanHeadline(title)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function titleTokens(title: string) {
  return normalizeHeadline(title)
    .split(" ")
    .map(stem)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

function jaccard(left: string[], right: string[]) {
  const a = new Set(left);
  const b = new Set(right);
  if (!a.size && !b.size) return 1;
  let overlap = 0;
  for (const word of a) if (b.has(word)) overlap += 1;
  return overlap / (a.size + b.size - overlap);
}

export function isNearDuplicateTitle(left: string, right: string) {
  const a = normalizeHeadline(left);
  const b = normalizeHeadline(right);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;
  const ta = titleTokens(left);
  const tb = titleTokens(right);
  if (ta.length < 3 || tb.length < 3) return jaccard(ta, tb) >= 0.85;
  const shared = ta.filter((word) => tb.includes(word));
  if (shared.length >= 5 && shared.length / Math.min(ta.length, tb.length) >= 0.8) return true;
  return jaccard(ta, tb) >= 0.72;
}

type DedupeFields = {
  title: string;
  slug?: string;
  sourceUrl?: string;
  thumbnail?: string;
};

function sameRemoteImage(left?: string, right?: string) {
  if (!left || !right) return false;
  if (left.startsWith("/cover") || right.startsWith("/cover")) return false;
  return canonicalizeUrl(left) === canonicalizeUrl(right);
}

export function isNearDuplicateStory(left: DedupeFields, right: DedupeFields) {
  if (left.sourceUrl && right.sourceUrl) {
    if (canonicalizeUrl(left.sourceUrl) === canonicalizeUrl(right.sourceUrl)) return true;
  }
  if (left.slug && right.slug && slugBase(left.slug) === slugBase(right.slug)) return true;
  if (sameRemoteImage(left.thumbnail, right.thumbnail)) return true;
  return isNearDuplicateTitle(left.title, right.title);
}

/** Keep the first of each near-duplicate cluster (call with newest-first lists). */
export function collapseNearDuplicates<T extends DedupeFields>(articles: T[]): T[] {
  const kept: T[] = [];
  const seenTitles = new Set<string>();
  const seenSlugs = new Set<string>();
  const seenSources = new Set<string>();

  for (const article of articles) {
    const titleKey = normalizeHeadline(article.title);
    const slugKey = article.slug ? slugBase(article.slug) : "";
    const sourceKey = article.sourceUrl ? canonicalizeUrl(article.sourceUrl) : "";

    if (titleKey && seenTitles.has(titleKey)) continue;
    if (slugKey && seenSlugs.has(slugKey)) continue;
    if (sourceKey && seenSources.has(sourceKey)) continue;

    // Only run fuzzy title checks against the newest kept window.
    const window = kept.slice(0, 40);
    if (window.some((other) => isNearDuplicateTitle(article.title, other.title))) continue;

    kept.push(article);
    if (titleKey) seenTitles.add(titleKey);
    if (slugKey) seenSlugs.add(slugKey);
    if (sourceKey) seenSources.add(sourceKey);
  }
  return kept;
}
