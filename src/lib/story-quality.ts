import { hostnameFromUrl, splitSentences } from "./utils";

export { isGenericBriefing, isGenericHeading, titleLooksTruncated } from "./utils";

export class SkipStoryError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "SkipStoryError";
  }
}

const GOSSIP =
  /\b(this morning'?s|co-parenting|opens up about|reveals all|looks stunning|dating rumou?rs?|love island|i'?m a celeb|strictly come dancing|soap spoilers?|unseen photos|red carpet looks?|following (?:their |her |his )?split|splits? from (?:her |his )?)\b/i;

/** Quizzes, puzzles, and other non-news formats that must never publish as briefings. */
const NON_NEWS =
  /\b(?:am quiz|a\.?m\.? quiz|morning quiz|evening quiz|weekly quiz|daily quiz|trivia(?:\s+quiz)?|crossword|sudoku|horoscope|wordle|spelling bee|who am i\??|test your knowledge|how well do you know|riddle of the day|brainteaser)\b/i;

const OUTLET_BY_HOST: Record<string, string> = {
  "manchestereveningnews.co.uk": "Manchester Evening News",
  "men-news.co.uk": "Manchester Evening News",
  "bbc.co.uk": "BBC",
  "bbc.com": "BBC",
  "theguardian.com": "The Guardian",
  "sky.com": "Sky News",
  "reuters.com": "Reuters",
  "apnews.com": "AP",
  "nytimes.com": "The New York Times",
  "cnn.com": "CNN",
  "punchng.com": "Punch",
};

export function isCelebrityGossip(title: string, extra = "") {
  return GOSSIP.test(`${title} ${extra}`);
}

export function isNonNewsContent(title: string, extra = "") {
  const text = `${title} ${extra}`.trim();
  if (!text) return false;
  if (NON_NEWS.test(text)) return true;
  if (/^quiz\s*[:\-–—]/i.test(title.trim())) return true;
  if (/\bquiz\b/i.test(title) && /\b(monopoly|history|m[aā]ori|teo|geography|sport)\b/i.test(text)) {
    return true;
  }
  return false;
}

export function looksLikeOutletName(value: string) {
  const name = value.trim();
  if (!name || name.length > 48) return false;
  if (/@|newsdesk|https?:\/\//i.test(name)) return false;
  if (/\(\s*[A-Z][a-z]+ [A-Z][a-z]+\s*\)/.test(name)) return false;
  return /[A-Za-z]/.test(name);
}

export function cleanSourceName(name: string, url = "") {
  const trimmed = (name || "").trim();
  if (looksLikeOutletName(trimmed)) return trimmed;
  const host = hostnameFromUrl(url);
  return OUTLET_BY_HOST[host] || host.replace(/\.(com|co\.uk|org|net)$/i, "").replace(/[-.]/g, " ");
}

function sentenceKey(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

/** Deduped prose stats — repeated one-liners must not count as a full briefing. */
export function uniqueProseStats(parts: Array<string | undefined>) {
  const seen = new Set<string>();
  let chars = 0;
  for (const part of parts) {
    if (!part?.trim()) continue;
    for (const sentence of splitSentences(part)) {
      const trimmed = sentence.replace(/\s+/g, " ").trim();
      if (trimmed.length < 40) continue;
      const key = sentenceKey(trimmed);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      chars += trimmed.length;
    }
  }
  return { sentences: seen.size, chars };
}

export function uniqueProseLength(parts: Array<string | undefined>) {
  return uniqueProseStats(parts).chars;
}

export function sourceTextLength(parts: Array<string | undefined>) {
  return parts
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim().length;
}

/** Require real depth: enough unique sentences, not the same line pasted repeatedly. */
export function hasEnoughSourceText(parts: Array<string | undefined>) {
  const stats = uniqueProseStats(parts);
  return stats.sentences >= 4 && stats.chars >= 520;
}

/** One-fact echo briefings / stub shells that waste SEO. */
export function isShallowBriefing(parts: Array<string | undefined>) {
  const stats = uniqueProseStats(parts);
  if (stats.sentences < 4) return true;
  if (stats.chars < 450) return true;
  const raw = sourceTextLength(parts);
  if (raw > 0 && stats.chars / raw < 0.4 && stats.sentences < 6) return true;
  return false;
}
