/**
 * Scrape-chrome detection — strip or reject publisher UI junk before writing.
 */

const CHROME_PATTERNS: RegExp[] = [
  /\bsave this story\b/i,
  /\bsign up\b/i,
  /\bsubscribe\b/i,
  /\badvertisement\b/i,
  /\bread more\b/i,
  /\bcontinue reading\b/i,
  /\bfollow us\b/i,
  /\bshare this (article|story)\b/i,
  /\bshare via\b/i,
  /\bcookie(s)? (policy|notice|settings)\b/i,
  /\bnewsletter\b/i,
  /\ball rights reserved\b/i,
  /\byou.?re reading\b/i,
  /\billustration by\b/i,
  /\blisten to this article\b/i,
  /\bread by an automated\b/i,
  /\bcopy link\b/i,
  /\bwhatsapp\b|\blinkedin\b|\breddit\b/i,
  /\brecommended (for you|stories)\b/i,
  /\brelated (articles|stories)\b/i,
  /^\s*updated:\s*/i,
  /^\s*published:\s*/i,
  /^\s*by [A-Z][a-z]+ [A-Z][a-z]+\s*$/i,
  /\bclick here\b/i,
  /\bterms of (service|use)\b/i,
  /\bprivacy policy\b/i,
  /\baccept (all )?cookies\b/i,
  /\bskip to (main )?content\b/i,
  /\bmenu\b.*\bsearch\b/i,
];

export function detectScrapeChrome(text: string): string[] {
  const hits: string[] = [];
  for (const re of CHROME_PATTERNS) {
    if (re.test(text)) hits.push(re.source.slice(0, 48));
  }
  return [...new Set(hits)];
}

export function stripScrapeChromeParagraphs(paras: string[]): {
  clean: string[];
  removed: number;
  chromeHits: string[];
} {
  const chromeHits: string[] = [];
  const clean: string[] = [];
  let removed = 0;
  for (const p of paras) {
    const hits = detectScrapeChrome(p);
    if (hits.length) {
      removed += 1;
      chromeHits.push(...hits);
      continue;
    }
    // Drop ultra-short nav crumbs
    if (p.trim().split(/\s+/).length < 12 && /^(home|news|world|sports|politics)\b/i.test(p)) {
      removed += 1;
      continue;
    }
    clean.push(p);
  }
  return { clean, removed, chromeHits: [...new Set(chromeHits)] };
}

export function isCleanExtraction(paras: string[]) {
  const { clean, chromeHits } = stripScrapeChromeParagraphs(paras);
  const text = clean.join(" ");
  if (clean.length < 2) return { ok: false as const, reason: "SOURCE_EXTRACTION_FAILED", chromeHits };
  if (text.length < 280) return { ok: false as const, reason: "SOURCE_EXTRACTION_FAILED", chromeHits };
  if (detectScrapeChrome(text).length >= 2) {
    return { ok: false as const, reason: "SCRAPE_CHROME", chromeHits: detectScrapeChrome(text) };
  }
  return { ok: true as const, clean, chromeHits };
}
