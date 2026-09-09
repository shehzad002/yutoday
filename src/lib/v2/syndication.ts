/**
 * Source-family / syndication helpers — cheap independence counting.
 */

import { hostFromUrl } from "./sources";

/** Domains that often syndicate wire copy. */
const WIRE_HOSTS = ["apnews.com", "reuters.com", "afp.com", "upi.com"];

/**
 * Bylines and credit lines that mark a page as a republished wire story. Two
 * outlets running the same AP copy are one witness, not two, so the credit is
 * what decides independence rather than the domain that hosts it.
 */
const WIRE_CREDIT =
  /\(\s*(?:ap|reuters|afp)\s*\)|\b(?:associated\s+press|reuters|agence\s+france-?presse|afp|united\s+press\s+international)\b/i;

/**
 * Which wire a page is republishing, or null when it is the outlet's own copy.
 * Independence counting collapses every outlet carrying the same wire into that
 * wire's single family.
 */
export function wireCreditFamily(text: string, url = "", name = ""): string | null {
  const host = hostFromUrl(url);
  for (const wire of WIRE_HOSTS) {
    if (host.endsWith(wire)) return wire.replace(/\.com$/, "");
  }
  const head = `${name} ${text}`.slice(0, 600);
  const hit = head.match(WIRE_CREDIT);
  if (!hit) return null;
  const token = hit[0].toLowerCase();
  if (/reuters/.test(token)) return "reuters";
  if (/afp|france-?presse/.test(token)) return "afp";
  if (/united\s+press/.test(token)) return "upi";
  return "ap";
}

const FAMILY_ALIASES: Record<string, string> = {
  "bbc.co.uk": "bbc",
  "bbc.com": "bbc",
  "theguardian.com": "guardian",
  "gu.com": "guardian",
  "nytimes.com": "nyt",
  "washingtonpost.com": "wapo",
  "wapo.st": "wapo",
  "cnn.com": "cnn",
  "nbcnews.com": "nbc",
  "cbsnews.com": "cbs",
  "abcnews.go.com": "abc",
  "foxnews.com": "fox",
  "news.google.com": "google_news",
  "news.yahoo.com": "yahoo",
  "msn.com": "msn",
};

export function sourceFamily(url: string, name = ""): string {
  const host = hostFromUrl(url);
  // Google/Yahoo wrappers: family from publisher name, not wrapper host
  if (/news\.google\.|news\.yahoo\.|apple\.news/i.test(host)) {
    const n = name || "";
    if (/reuters/i.test(n)) return "reuters";
    if (/\bap\b|associated press/i.test(n)) return "ap";
    if (/bbc/i.test(n)) return "bbc";
    if (/guardian/i.test(n)) return "guardian";
    if (/nytimes|new york times/i.test(n)) return "nyt";
    if (/washington post|wapo/i.test(n)) return "wapo";
    if (/cnn/i.test(n)) return "cnn";
    if (/cbc/i.test(n)) return "cbc";
    if (/abc\.net\.au|australian broadcasting/i.test(n)) return "abc_au";
    if (/sky news/i.test(n)) return "sky";
    if (/fox news/i.test(n)) return "fox";
    if (/cbs news/i.test(n)) return "cbs";
    if (/nbc news/i.test(n)) return "nbc";
    if (/smh|sydney morning/i.test(n)) return "smh";
    if (/news\.com\.au/i.test(n)) return "news_au";
    if (/the age/i.test(n)) return "theage";
    if (/globe and mail/i.test(n)) return "globe";
    if (/politico/i.test(n)) return "politico";
    if (/npr/i.test(n)) return "npr";
    // A regional wrapper host is not a publisher. "ca.news.yahoo.com" and
    // "uk.news.yahoo.com" carry one syndicated copy between them, so a name
    // that only repeats the wrapper host must collapse to the aggregator
    // rather than mint a per-region family that looks independent.
    const named = n.trim().toLowerCase();
    // The aggregator's own brand is not a publisher. "Yahoo News UK" names the
    // mirror, not whoever reported the story, and treating it as a publisher
    // let a syndicated copy stand in as a second independent source.
    if (/^(?:yahoo|msn|google|apple)\b|\byahoo news\b|\bmsn\b/i.test(named)) {
      return /yahoo/i.test(named) || /yahoo/i.test(host)
        ? "yahoo"
        : /msn/i.test(named) || /msn/i.test(host)
          ? "msn"
          : "google_news_unknown";
    }
    if (named && !host.toLowerCase().includes(named.replace(/^www\./, ""))) {
      return `named:${named.slice(0, 40)}`;
    }
    if (/yahoo/i.test(host)) return "yahoo";
    if (/apple\.news/i.test(host)) return "apple_news";
    return "google_news_unknown";
  }
  if (FAMILY_ALIASES[host]) return FAMILY_ALIASES[host];
  for (const [h, fam] of Object.entries(FAMILY_ALIASES)) {
    if (host.endsWith(h) || host.includes(h)) return fam;
  }
  if (/reuters/i.test(name) || host.includes("reuters")) return "reuters";
  if (/\bap\b|associated press/i.test(name) || host.includes("apnews")) return "ap";
  // "bbc.co.uk" and "dailymail.co.uk" are different publishers, so a two-label
  // ccTLD needs three labels to stay distinct.
  if (host) {
    const labels = host.split(".");
    const keep = /^(?:co|com|org|net|gov|ac)\.[a-z]{2}$/i.test(labels.slice(-2).join("."))
      ? 3
      : 2;
    return labels.slice(-keep).join(".");
  }
  return (name || "unknown").toLowerCase().slice(0, 40);
}

export function countIndependentSources(
  sources: { url: string; name?: string; tier?: string; text?: string }[],
): {
  independentSourceCount: number;
  primarySourceCount: number;
  syndicatedSourceCount: number;
  families: string[];
} {
  const families = new Set<string>();
  let primary = 0;
  let syndicated = 0;
  for (const s of sources) {
    const fam = sourceFamily(s.url, s.name || "");
    if (fam === "google_news_unknown" || fam === "yahoo" || fam === "msn" || fam === "apple_news") {
      syndicated += 1;
      continue;
    }
    // Republished wire copy is the wire's reporting wherever it is hosted, so
    // every outlet carrying it collapses into that one family.
    const wire = s.text ? wireCreditFamily(s.text, s.url, s.name || "") : null;
    families.add(wire ? `wire:${wire}` : fam);
    if (s.tier === "A") primary += 1;
  }
  return {
    independentSourceCount: families.size,
    primarySourceCount: primary,
    syndicatedSourceCount: syndicated,
    families: [...families],
  };
}
