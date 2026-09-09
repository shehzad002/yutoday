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

/** When the story was first published — used for “X ago” on cards and feeds. */
export function postedAt(article: { updatedAt?: string; publishedAt: string }) {
  return article.publishedAt;
}

/** Last editorial/repair touch — for structured data only, not feed timestamps. */
export function modifiedAt(article: { updatedAt?: string; publishedAt: string }) {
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
  const mins = Math.max(1, Math.round(minutes));
  return `${mins} min read`;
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
  let text = decodeHtmlEntities(value || "")
    .replace(/\s+/g, " ")
    .trim();

  // Drop publisher suffixes: " - Nine.com.au", " | ESPN", truncated " - Nine.co…"
  text = text
    .replace(
      /\s*[-–—|:]\s*(?:Nine(?:\.com(?:\.au)?)?|ESPN|BBC(?: News)?|Reuters|AP(?: News)?|Sky Sports|The Guardian|Motorsport(?:\.com)?|the-race\.com|The Race|NBC Sports|CNN|Bloomberg|Variety|Philstar|Philippine Star|Hindustan Times|Times of India|The Canberra Times|Canberra Times|Daily Mail|New York Post|TheWrap|ABC News|CBS News|Fox News|Formula\s*1|Autosport|Associated Press|Al Jazeera|The Athletic|SB Nation|Channel NewsAsia|CNA)\s*(?:…|\.{2,})?\s*$/i,
      "",
    )
    .replace(/\s*[-–—|:]\s*[A-Za-z0-9][A-Za-z0-9.-]{0,28}…\s*$/u, "")
    .replace(/\s*[-–—|:]\s*[A-Za-z0-9-]+(?:\.[A-Za-z]{2,}){1,3}\s*(?:…|\.{2,})?\s*$/i, "")
    .replace(/\s*\|\s*[^|]+$/u, "")
    .trim();

  // Mid-clamp leftovers: "…liberalism being m…" (lowercase stub only — keep "GP", "US")
  if (/…\s*$/u.test(text)) {
    const without = text.replace(/…\s*$/u, "").trim();
    const clipped = without.match(/^(.*\s)([a-z]{1,5})$/);
    text = clipped && clipped[1].length >= 36 ? clipped[1].trim() : without;
  }

  return text;
}

export function titleLooksTruncated(title: string) {
  const value = (title || "").trim();
  if (!value) return true;
  if (/…\s*$/u.test(value)) return true;
  if (/\s[-–—|:]\s*\S{1,18}…\s*$/u.test(value)) return true;
  // Cut mid-word leftovers from slug/title clamps ("…acros", "…nears")
  if (/\b[a-z]{2,6}$/u.test(value) && !/\b(?:US|UK|EU|UN|AI|GP|CEO|FBI|a|an|to|in|on|of|or|vs|by)\s*$/i.test(value)) {
    if (/\b(?:acros|nears|diagon|co|tit|harm|go|th|an|ye)$/i.test(value)) return true;
  }
  // Dangling connector / incomplete clause at the end
  if (
    /\b(?:the|a|an|and|or|of|to|for|from|with|during|after|before|until|into|over|under|as|by|at|in|on|vs\.?)\s*$/i.test(
      value,
    )
  ) {
    return true;
  }
  // Incomplete questions ("what space is diagonally")
  if (/\b(?:what|who|which|how|why)\b.+\b(?:is|are|was|were)\b.+\b(?:diagonally|across|called|named)\s*$/i.test(value)) {
    return true;
  }
  return false;
}

const STUB_COPY =
  /details are still coming in|yutoday briefing (?:covers|gathers) the confirmed facts|being watched because it can affect readers, markets|officials, companies, and independent outlets are still publishing|additional on-the-record detail was limited|how yutoday is covering|writes an original briefing around|the newsroom gathers the confirmed facts|watch for official statements, follow-up data|page will be refreshed as the story develops|among the latest .+ stories in circulation|publishes an original briefing rather than|original reporting is credited to|see more headlines|first reported the story|among the first outlets to surface|reported context includes the following|this (?:world|technology|politics|business|sports|entertainment|science|health|climate) story is being watched|keeps the page useful for readers|want the story in one place|credits? the originating outlet|structured briefing with takeaways|check back for the next desk update|additional on-the-record detail was limited when this briefing|stuff morning quiz|morning quiz:\s*september/i;

const SCRAPED_GARBAGE =
  /spdx-license-identifier|copyright google llc|copyright the closure library|failed to get soy|function\s*\(|=>\s*\{|var\s+[a-z]{1,3}\s*=|const\s+[a-z]{1,3}\s*=|window\.|document\.|addEventListener|getElementById|querySelector|\.prototype\.|mit-style license|haa\[|iaa\s*=|_\.[a-z]{1,3}\s*=|hydration source|not in dom|\.js\b.*\{|eslint|use strict|webpack|chunk/i;

const PHOTO_CAPTION =
  /^(?:link\s+)?[A-Z][A-Za-z .,'-]{2,40},\s+[A-Z][A-Za-z .,'-]{2,40}\s+-\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|\d)/i;

const OUTLET_TAIL =
  /\b(thewrap|the seattle times|seattle times|variety|hollywood|hollywood news|espn|bbc|cnn|forbes|bloomberg|reuters|associated press|the guardian|daily mail|new york post)\s*$/i;

/** Split on sentence ends without breaking "No. 1", "U.S.", "Mr.", etc. */
export function splitSentences(value: string) {
  const protectedText = (value || "").replace(
    /\b(No|Mr|Mrs|Ms|Dr|Jr|Sr|Prof|Gen|Rep|Sen|Gov|U\.S|U\.K|Inc|Ltd|Co|vs)\./gi,
    "$1\u2044",
  );
  return protectedText
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.replace(/\u2044/g, ".").trim())
    .filter(Boolean);
}

/** Strip Getty captions / gallery chrome stuck onto scraped copy. */
export function stripScrapedChrome(value: string) {
  return cleanNewsText(value || "")
    .replace(
      /^(?:Link\s+)?[A-Z][A-Za-z .,'-]{2,40},\s+[A-Z][A-Za-z .,'-]{2,40}\s+-\s+[\s\S]{8,420}?\(Photo by[^)]+\)\s*/i,
      "",
    )
    .replace(/\b(?:[A-Za-z ]+ via )?Getty Images\b/gi, " ")
    .replace(/\bPhoto by [^.]{8,80}\./gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function looksLikeProseSentence(sentence: string) {
  if (sentence.length < 55 || sentence.length > 420) return false;
  if (SCRAPED_GARBAGE.test(sentence)) return false;
  if (/^\d+\b/.test(sentence)) return false;
  if (!/^[A-Z“"‘']/.test(sentence)) return false;
  if (/click to expand|mega menu|read next:|preferred source/i.test(sentence)) return false;
  if (
    /\b(thewrap|seattle times|variety|espn|bbc\.com|the guardian)\b/i.test(sentence) &&
    sentence.length < 140 &&
    !/[.!?]$/.test(sentence)
  ) {
    return false;
  }
  return /[a-z]{3,}/.test(sentence);
}

/** Pull readable news sentences out of a blob that also contains scripts / sidebars. */
export function salvageProse(value: string) {
  let text = stripScrapedChrome(value);
  text = text
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/Copyright[^\n.]{0,100}SPDX-License-Identifier:[^\n]*/gi, " ")
    .replace(/\b(?:var|let|const)\s+[a-zA-Z_$][\w$]*\s*=\s*[^;]{0,280};/g, " ")
    .replace(/\bfunction\s*[a-zA-Z_$]*\s*\([^)]*\)\s*\{[\s\S]{0,500}?\}/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return splitSentences(text).filter(looksLikeProseSentence).join(" ").trim();
}

export function isScrapedGarbage(value: string) {
  const raw = value || "";
  if (!raw.trim()) return true;
  if (SCRAPED_GARBAGE.test(raw)) return true;
  const text = stripScrapedChrome(raw);
  if (!text) return true;
  if (PHOTO_CAPTION.test(text) && text.length < 400) return true;
  if (/\(Photo by .+\)/i.test(text) && text.length < 320 && !/[.!?].{50}/.test(text)) return true;
  const codey = (text.match(/[{};=]|function|\bvar\b|\bconst\b|\blet\b/g) || []).length;
  if (codey >= 4 && codey / Math.max(text.split(/\s+/).length, 1) > 0.08) return true;
  return false;
}

export function isGenericBriefing(value: string) {
  return !value?.trim() || STUB_COPY.test(value) || isScrapedGarbage(value);
}

export function isGenericHeading(value: string) {
  return /^(what we know so far|why this story matters|the latest reporting|how yutoday is covering it|what happens next)$/i.test(
    value.trim(),
  );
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

const TITLE_STOP = new Set([
  "the",
  "a",
  "an",
  "in",
  "of",
  "for",
  "to",
  "and",
  "or",
  "at",
  "on",
  "is",
  "as",
  "with",
  "from",
  "after",
  "over",
  "into",
  "about",
  "vs",
  "no",
  "latest",
  "news",
  "remains",
  "near",
  "nears",
  "says",
  "said",
]);

export function titleKeywords(title: string) {
  return (title || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .map((word) => word.replace(/^'+|'+$/g, ""))
    .filter((word) => word.length > 2 && !TITLE_STOP.has(word));
}

/** Require shared keywords so related-story chrome cannot become the lead. */
export function isOnTopic(title: string, text: string) {
  const tokens = titleKeywords(title);
  if (tokens.length < 2) return true;
  const hay = (text || "").toLowerCase();
  const hits = tokens.filter((token) => hay.includes(token)).length;
  if (hits >= 2) return true;
  const distinctive = tokens.filter((token) => token.length >= 7 || token.includes("-"));
  return distinctive.some((token) => hay.includes(token));
}

const RELATED_OUTLET_LABEL =
  /\b(?:Nine\.com\.au|Motorsport\.com|the-race\.com|The Race|ESPN|BBC(?:\.com)?|Sky Sports|Reuters|Associated Press|The Canberra Times|Canberra Times|The Guardian|Autosport|Formula1\.com|formula1\.com|NDTV|Ynetnews|Arab News|Hindustan Times|Times of India|Philstar|ABS-CBN|TheWrap|Seattle Times|Variety|AP News|CNN|Fox Sports|NBC Sports|CBS Sports|Al Jazeera|Channel NewsAsia|CNA|The Athletic)\b/gi;

/** Google News "related stories" dumps look like: Headline Outlet Headline Outlet… */
export function isRelatedHeadlineDump(value: string) {
  const text = value || "";
  if (!text.trim()) return false;
  const labels = text.match(RELATED_OUTLET_LABEL) || [];
  const domains = text.match(/\b[A-Za-z0-9-]+\.(?:com\.au|co\.uk|com|net|org)\b/gi) || [];
  const unique = new Set(
    [...labels, ...domains]
      .map((item) => item.toLowerCase().replace(/^the\s+/, ""))
      .filter((item) => !/^(www|http|https)$/i.test(item)),
  );
  if (unique.size < 2) return false;
  const sentences = (text.match(/[.!?]/g) || []).length;
  // Many outlet labels, few real sentences → related-story paste.
  if (unique.size >= 2 && sentences <= 1 && text.length > 100) return true;
  if (unique.size >= 3 && sentences < unique.size) return true;
  // Glued cluster: outlet name appears mid-string then another outlet soon after.
  if (
    unique.size >= 2 &&
    /(?:The Race|formula1\.com|Nine\.com\.au|ESPN|Motorsport\.com).{10,220}?(?:formula1\.com|ESPN|The Race|Motorsport\.com|The Canberra Times|Nine\.com\.au)/i.test(
      text,
    ) &&
    sentences < 3
  ) {
    return true;
  }
  // Same cluster pasted twice.
  const first = text.slice(0, Math.min(90, Math.floor(text.length / 3)));
  if (first.length >= 50 && text.indexOf(first, first.length) > 0 && unique.size >= 2) return true;
  return false;
}

/** Keep real prose; cut off trailing related-headline paste. */
export function stripRelatedHeadlineDump(value: string) {
  let text = cleanNewsText(value || "");
  if (!text) return "";

  // Cut at the first "Title Case headline + Outlet" after a completed sentence.
  const cut = text.search(
    /\.\s+[A-Z“"'‘][^.]{12,200}?\s+(?:Nine\.com\.au|Motorsport\.com|the-race\.com|The Race|ESPN|BBC(?:\.com)?|Sky Sports|Reuters|The Canberra Times|Canberra Times|The Guardian|Autosport|NDTV|Ynetnews|Hindustan Times|Times of India|Philstar|TheWrap|Variety|AP News|CNN|formula1\.com|Formula1\.com|Al Jazeera)\b/,
  );
  if (cut >= 40) {
    text = text.slice(0, cut + 1).trim();
  }

  // Glued dump with almost no real prose — drop entirely.
  if (isRelatedHeadlineDump(text)) {
    const kept = splitSentences(text).filter((sentence) => {
      if (isRelatedHeadlineDump(sentence)) return false;
      const hasOutlet = RELATED_OUTLET_LABEL.test(sentence);
      RELATED_OUTLET_LABEL.lastIndex = 0;
      if (hasOutlet && !/[.!?]$/.test(sentence)) return false;
      // Real news sentences usually contain a clear verb clause and end in punctuation.
      if (!/[.!?]"?$/.test(sentence) && sentence.length < 100) return false;
      return sentence.length >= 55 && /[a-z]{3,}/.test(sentence) && /\b(?:said|says|was|were|has|have|will|after|before|from|with)\b/i.test(sentence);
    });
    text = kept.join(" ").trim();
  }

  return text.trim();
}

/** Collapse identical / near-identical sentences so echo briefings don't look padded. */
export function collapseRepeatedSentences(value: string) {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const sentence of splitSentences(value || "")) {
    const trimmed = sentence.replace(/\s+/g, " ").trim();
    if (!trimmed) continue;
    const key = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100);
    if (key.length >= 30 && seen.has(key)) continue;
    if (key.length >= 30) seen.add(key);
    kept.push(trimmed);
  }
  return kept.join(" ").trim();
}

/** Clean briefing copy. Never mid-word chop; only collapse true duplicated dumps. */
export function sanitizeBriefing(value: string, max = 4000) {
  let text = stripScrapedChrome(value);
  if (!text) return "";
  text = stripRelatedHeadlineDump(text);
  if (!text) return "";

  if (STUB_COPY.test(text)) {
    const kept = splitSentences(text).filter((sentence) => !STUB_COPY.test(sentence));
    text = kept.join(" ").trim();
    if (!text) return "";
  }

  if (isRelatedHeadlineDump(text)) return "";
  if (isScrapedGarbage(text)) {
    text = salvageProse(text);
    if (!text) return "";
  }

  text = collapseRepeatedSentences(text);
  if (!text) return "";

  // Collapse duplicated RSS dumps only when the repeated unit is a full sentence.
  for (let size = Math.min(280, Math.floor(text.length / 2)); size >= 60; size -= 4) {
    let chunk = text.slice(0, size).trim();
    const boundary = Math.max(
      chunk.lastIndexOf(". "),
      chunk.lastIndexOf("! "),
      chunk.lastIndexOf("? "),
      /[.!?]$/.test(chunk) ? chunk.length - 1 : -1,
    );
    if (boundary >= 48) chunk = chunk.slice(0, boundary + 1).trim();
    if (!/[.!?]$/.test(chunk) || chunk.length < 48) continue;
    if (text.startsWith(chunk) && text.indexOf(chunk, chunk.length) > 0) {
      text = chunk;
      break;
    }
  }

  return clampText(text, max);
}

export function isGenericTakeaway(value: string) {
  const text = (value || "").trim();
  if (!text || isGenericBriefing(text)) return true;
  if (/^\d+\b/.test(text)) return true;
  if (!/^[A-Z“"‘']/.test(text)) return true;
  if (text.endsWith("…") && text.length < 100 && !/[.!?].{20}/.test(text.replace(/…$/, ""))) {
    // Mid-chop leftovers like "…said ye…"
    if (/\b(ye|yester|th|an|th)$/i.test(text.replace(/…$/, "").trim())) return true;
  }
  if (
    /\b(thewrap|the seattle times|seattle times|variety|espn|bbc\.com|sky sports|the guardian)\s*$/i.test(
      text,
    )
  ) {
    return true;
  }
  if (
    /preview,\s*predictions|lineups?|player ratings|post-match reaction|we ain.?t go|sports illustrated|official site|makes it \d+ weeks|banner summer|summer box office as it crosses|keeps the page useful|nine\.com\.au|motorsport\.com|the-race\.com|canberra times/i.test(
      text,
    )
  ) {
    return true;
  }
  if (isRelatedHeadlineDump(text)) return true;
  if (
    /\b(bbc\.com|espn|sky sports|the guardian|thewrap|seattle times|variety)\b/i.test(text) &&
    text.length < 140
  ) {
    return true;
  }
  if (/[‘"][^’”"]{8,}$/.test(text) && !/[.!?]$/.test(text)) return true;
  return false;
}

/** Truncate on a sentence or word boundary — never mid-word. */
export function clampText(value: string, max: number) {
  const trimmed = cleanNewsText(value);
  if (trimmed.length <= max) return trimmed;
  const window = trimmed.slice(0, max);
  const sentenceEnd = Math.max(
    window.lastIndexOf(". "),
    window.lastIndexOf("! "),
    window.lastIndexOf("? "),
    window.lastIndexOf(".”"),
    window.lastIndexOf(".”"),
  );
  if (sentenceEnd >= Math.floor(max * 0.45)) {
    return window.slice(0, sentenceEnd + 1).trim();
  }
  const wordEnd = window.lastIndexOf(" ");
  if (wordEnd >= Math.floor(max * 0.6)) {
    return `${window.slice(0, wordEnd).trimEnd()}…`;
  }
  return `${window.trimEnd()}…`;
}

export function hostnameFromUrl(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
