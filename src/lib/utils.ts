export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function hashString(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function formatCount(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)}K`;
  return String(value);
}

export function formatViews(value: number) {
  const count = Math.max(0, value);
  return `${formatCount(count)} view${count === 1 ? "" : "s"}`;
}

export function postedAt(article: { updatedAt?: string; publishedAt: string }) {
  return article.updatedAt || article.publishedAt;
}

export function formatTimeAgo(dateInput: string | Date) {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diff = Date.now() - date.getTime();
  if (!Number.isFinite(diff) || diff < 45_000) return "just now";
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.floor(months / 12);
  return `${years} year${years === 1 ? "" : "s"} ago`;
}

export function formatCompactTimeAgo(dateInput: string | Date) {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diff = Date.now() - date.getTime();
  if (!Number.isFinite(diff) || diff < 45_000) return "now";
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatTimeAgo(date);
}

export function formatReadDuration(minutes: number) {
  const totalSeconds = Math.max(45, Math.round(minutes * 60));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatDate(dateInput: string) {
  return new Date(dateInput).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function wordCount(...parts: string[]) {
  return parts
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
}

export function articlePlainText(article: {
  title: string;
  lead?: string;
  excerpt?: string;
  sections?: { heading: string; body: string }[];
  whatNext?: string;
  keyTakeaways?: string[];
  faq?: { question: string; answer: string }[];
}) {
  return [
    article.title,
    article.lead || "",
    article.excerpt || "",
    ...(article.sections || []).flatMap((section) => [section.heading, section.body]),
    article.whatNext || "",
    ...(article.keyTakeaways || []),
    ...(article.faq || []).flatMap((item) => [item.question, item.answer]),
  ].join(" ");
}

/** Average news briefing pace. Returns fractional minutes so the duration badge can show seconds. */
export function estimateReadMinutes(text: string) {
  const words = wordCount(text);
  return Math.max(0.75, words / 220);
}

export function unique<T>(items: T[]) {
  return [...new Set(items)];
}

const HTML_NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "\u2019",
  lsquo: "\u2018",
  rdquo: "\u201D",
  ldquo: "\u201C",
  ndash: "\u2013",
  mdash: "\u2014",
  hellip: "\u2026",
  pound: "£",
  euro: "€",
  copy: "©",
  reg: "®",
  trade: "™",
};

function fromCodePoint(code: number) {
  if (!Number.isFinite(code) || code < 1 || code > 0x10ffff) return "";
  if (code === 160) return " ";
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

function decodeHtmlEntitiesOnce(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name: string) => HTML_NAMED[name.toLowerCase()] ?? match);
}

/** Turn `doctor&#8217;s` / `&amp;#8216;ragging&amp;#8217;` into real punctuation. */
export function decodeHtmlEntities(value: string) {
  if (!value || !value.includes("&")) return value;
  let current = value;
  for (let i = 0; i < 3; i += 1) {
    const next = decodeHtmlEntitiesOnce(current);
    if (next === current) break;
    current = next;
  }
  return current;
}

export function cleanHeadline(value: string) {
  return decodeHtmlEntities(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanNewsText(value: string) {
  return decodeHtmlEntities(value || "")
    .replace(/\b(read more|continue reading|read the full(?: story| article)?|click here|see more|learn more)\s*[:\-–]?\s*https?:\/\/\S+/gi, "")
    .replace(/https?:\/\/[^\s)>\]]+/gi, "")
    .replace(/\b(read more|continue reading|click here|see more)\s*[:\-–.…]*\s*$/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;!?])/g, "$1")
    .trim();
}

export function clampText(value: string, max: number) {
  const trimmed = cleanNewsText(value);
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

export function hostnameFromUrl(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
