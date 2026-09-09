import type { Article, ArticleSection } from "./types";
import {
  clampText,
  cleanNewsText,
  isGenericBriefing,
  isGenericHeading,
  isGenericTakeaway,
  sanitizeBriefing,
  splitSentences,
} from "./utils";

const HEADING_FALLBACK: Record<string, string> = {
  "what we know so far": "What happened",
  "the latest reporting": "More details",
  "why this story matters": "Why it matters",
  "how yutoday is covering it": "More details",
  "what happens next": "What happens next",
};

function renameHeading(heading: string) {
  const key = heading.trim().toLowerCase();
  return HEADING_FALLBACK[key] || heading;
}

function rawFallback(value: string, max: number) {
  const text = cleanNewsText(value || "");
  if (text.length < 25) return "";
  const cleaned = sanitizeBriefing(text, max);
  if (cleaned && cleaned.length >= 25) return cleaned;
  if (isGenericBriefing(text) && text.length < 90) return "";
  return clampText(text, max);
}

/** Never blank a story that still has readable copy buried under stub headings. */
export function displayLead(article: Article) {
  const candidates = [
    article.lead,
    article.excerpt,
    ...(article.sections || []).map((section) => section.body),
  ];
  for (const candidate of candidates) {
    const cleaned = sanitizeBriefing(candidate || "", 480);
    if (cleaned && cleaned.length > 25) return cleaned;
  }
  for (const candidate of candidates) {
    const fallback = rawFallback(candidate || "", 480);
    if (fallback) return fallback;
  }
  return "";
}

export function displaySections(article: Article): ArticleSection[] {
  const out: ArticleSection[] = [];
  const seen = new Set<string>();

  for (const section of article.sections || []) {
    if (
      /^price and availability$/i.test(section.heading.trim()) &&
      article.category === "sports"
    ) {
      continue;
    }
    let body = sanitizeBriefing(section.body, 5000);
    if (!body || isGenericBriefing(body)) {
      body = rawFallback(section.body || "", 5000);
    }
    if (!body) continue;
    const key = body.slice(0, 96).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      heading: isGenericHeading(section.heading)
        ? renameHeading(section.heading)
        : section.heading,
      body,
    });
  }

  if (!out.length) {
    const fallback = displayLead(article);
    if (fallback && fallback.length > 40) {
      out.push({ heading: "What happened", body: fallback });
    }
  }

  return out;
}

function overlapsHeadline(title: string, item: string) {
  const stop = new Set(["with", "from", "that", "this", "have", "were", "been", "into", "over", "after"]);
  const tokens = (value: string) =>
    value
      .toLowerCase()
      .split(/\W+/)
      .filter((word) => word.length > 3 && !stop.has(word));
  const titleTokens = new Set(tokens(title));
  const itemTokens = tokens(item);
  if (!itemTokens.length || !titleTokens.size) return false;
  const hits = itemTokens.filter((word) => titleTokens.has(word)).length;
  return hits / itemTokens.length >= 0.65 && itemTokens.length <= 14;
}

export function displayTakeaways(article: Article, sections: ArticleSection[]) {
  const title = (article.title || "").trim();
  const titleKey = title.toLowerCase().replace(/[.!?]+$/, "");
  const items = (article.keyTakeaways || [])
    .map((item) => sanitizeBriefing(item, 280))
    .filter((item) => {
      if (!item || isGenericTakeaway(item)) return false;
      if (item.endsWith(" ye") || /\bsaid ye\b/i.test(item)) return false;
      const normalized = item.trim().toLowerCase().replace(/[.!?]+$/, "");
      if (!normalized || normalized === titleKey) return false;
      if (titleKey && (titleKey.includes(normalized) || normalized.includes(titleKey))) return false;
      if (overlapsHeadline(title, item)) return false;
      return true;
    });
  if (items.length) return items;
  return sections
    .flatMap((section) => splitSentences(section.body))
    .map((part) => part.trim())
    .filter((part) => {
      if (part.length < 50 || part.length > 180) return false;
      const normalized = part.toLowerCase().replace(/[.!?]+$/, "");
      if (titleKey && (titleKey.includes(normalized) || normalized.includes(titleKey))) return false;
      if (overlapsHeadline(title, part)) return false;
      return !isGenericTakeaway(part);
    })
    .slice(0, 3);
}
