/**
 * Optional Brave News Search acquisition. Discovery only — never CORE evidence.
 * Default OFF. Does not replace RSS or change extraction / safety gates.
 */
import { classifySourceTier, hostFromUrl } from "./sources";
import { sourceFamily } from "./syndication";
import type { EventSpine } from "./same-event";
import type { V2Cluster } from "./types";

export const BRAVE_NEWS_ENDPOINT = "https://api.search.brave.com/res/v1/news/search";
export const BRAVE_MAX_QUERIES_PER_EVENT = 2;

const WRAPPER = /news\.google\.|news\.yahoo\.|msn\.com|apple\.news/i;
const JUNK =
  /newsbreak\.|beforeitsnews|clickhole|theonion|buzzfeed\.|reddit\.|youtube\.|wikipedia\.|facebook\.|twitter\.|x\.com|tiktok\.|medium\.com|substack\.com/i;
const OPINION = /\b(opinion|editorial|op-ed|\/oped\/|commentisfree|columnists?)\b/i;
const SYNDICATE_HINT = /\b(via ap|associated press|reuters)\b/i;

const QUERY_STOP = new Set(
  `a an the and or but if as at by for from in into of on to with without this that these those says said after news live update updates latest breaking exclusive report reports`.split(
    /\s+/,
  ),
);

export type BraveHit = {
  url: string;
  domain: string;
  title: string;
  snippet: string;
  published?: string;
  query: string;
  freshness: string;
};

export type BraveRejectReason =
  | "same_family"
  | "seen_url"
  | "syndication_wrapper"
  | "opinion_editorial"
  | "junk_aggregator"
  | "unrelated"
  | "low_tier"
  | "invalid_url";

export type BraveSearchStats = {
  enabled: boolean;
  invoked: boolean;
  reason?: string;
  apiRequests: number;
  queries: string[];
  freshnessUsed: string[];
  rawHits: number;
  keptCandidates: number;
  newIndependentUrls: number;
  rejectedSyndication: number;
  rejectedWrongEvent: number;
  rejectedOpinionJunk: number;
  rejectedSeen: number;
  rejectedOther: number;
};

export function isBraveSearchEnabled(override?: boolean): boolean {
  if (override === true) return Boolean(process.env.BRAVE_SEARCH_API_KEY);
  if (override === false) return false;
  return process.env.V2_BRAVE_SEARCH_ENABLED === "true" && Boolean(process.env.BRAVE_SEARCH_API_KEY);
}

export function emptyBraveStats(enabled: boolean): BraveSearchStats {
  return {
    enabled,
    invoked: false,
    apiRequests: 0,
    queries: [],
    freshnessUsed: [],
    rawHits: 0,
    keptCandidates: 0,
    newIndependentUrls: 0,
    rejectedSyndication: 0,
    rejectedWrongEvent: 0,
    rejectedOpinionJunk: 0,
    rejectedSeen: 0,
    rejectedOther: 0,
  };
}

export function braveCountry(cluster: V2Cluster): "US" | "GB" | "CA" | "AU" {
  if (cluster.primaryCountry === "UK") return "GB";
  if (cluster.primaryCountry === "CA") return "CA";
  if (cluster.primaryCountry === "AU") return "AU";
  return "US";
}

function cleanPart(value: string) {
  return value
    .replace(/[-–|:].{0,80}$/g, " ")
    .replace(/[^A-Za-z0-9.\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function shortAction(spine: EventSpine, title: string): string {
  if (spine.action && spine.action.length <= 28) return cleanPart(spine.action);
  if (spine.resultOrStatus && spine.resultOrStatus.length <= 28) return cleanPart(spine.resultOrStatus);
  const verb = title.match(
    /\b(ban(?:ned|s)?|tariffs?|sanction(?:s|ed)?|crash(?:ed)?|dies?|died|killed|announced|released|rename[ds]?|warning|missing|retired|imposed|struck|strikes)\b/i,
  );
  return verb?.[1] || "";
}

export function buildBraveQueries(cluster: V2Cluster, spine: EventSpine): string[] {
  const title = cluster.title.replace(/\s+/g, " ").trim();
  const entity =
    cleanPart(spine.primaryEntities[0] || "") ||
    (title.match(/\b[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2}\b/) || [])[0] ||
    "";
  const action = shortAction(spine, title);
  const loc = cleanPart(spine.location || "");
  const date =
    spine.eventDate && !/^(today|yesterday|this week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.test(
      spine.eventDate,
    )
      ? spine.eventDate
      : "";
  const secondary = cleanPart(spine.primaryEntities[1] || spine.secondaryEntities[0] || "");
  const parts = (...xs: string[]) =>
    xs
      .map((x) => x.trim())
      .filter((x) => x && !QUERY_STOP.has(x.toLowerCase()))
      .filter((x, i, arr) => arr.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i)
      .join(" ")
      .slice(0, 80)
      .trim();

  const drafts = [
    parts(entity, action, loc && loc.toLowerCase() !== entity.toLowerCase() ? loc : ""),
    parts(entity, action || secondary, date || secondary),
  ].filter((q) => q.split(/\s+/).length >= 2 && q.length >= 8);

  const uniq: string[] = [];
  for (const q of drafts) {
    if (!uniq.some((u) => u.toLowerCase() === q.toLowerCase())) uniq.push(q);
    if (uniq.length >= BRAVE_MAX_QUERIES_PER_EVENT) break;
  }
  return uniq;
}

export function shouldInvokeBrave(input: {
  importance: number;
  independentFamilies: number;
  sourcesUsed: number;
  sameEventReject: number;
  verifiedMultiCore?: number;
}): { ok: boolean; reason: string } {
  if (input.importance < 40) return { ok: false, reason: "below_importance" };
  if (input.sourcesUsed < 2) return { ok: true, reason: "missing_second_source" };
  if (input.sameEventReject > 0) return { ok: true, reason: "same_event_reject" };
  if ((input.verifiedMultiCore ?? 1) === 0) return { ok: true, reason: "no_shared_core" };
  if (input.independentFamilies < 2) return { ok: true, reason: "weak_independent_families" };
  return { ok: false, reason: "coverage_sufficient" };
}

function normalizeUrl(url: string) {
  return url.replace(/\/+$/, "").split("#")[0].toLowerCase();
}

export function filterBraveHit(
  hit: BraveHit,
  opts: {
    seenUrls: Set<string>;
    seenFamilies: Set<string>;
    eventKeys: string[];
  },
): BraveRejectReason | null {
  if (!hit.url || !/^https?:\/\//i.test(hit.url)) return "invalid_url";
  const key = normalizeUrl(hit.url);
  if (opts.seenUrls.has(key)) return "seen_url";
  if (/\byahoo\.com\b|\bnews\.yahoo\b|\bmsn\.com\b/i.test(`${hit.url} ${hit.domain}`)) return "syndication_wrapper";
  if (WRAPPER.test(hit.url) || JUNK.test(hit.url)) return "junk_aggregator";
  if (OPINION.test(hit.url) || OPINION.test(hit.title)) return "opinion_editorial";
  const fam = sourceFamily(hit.url, hit.domain);
  if (opts.seenFamilies.has(fam) && fam !== "google_news_unknown") return "same_family";
  if (fam === "yahoo" || fam === "msn") return "syndication_wrapper";
  if (SYNDICATE_HINT.test(`${hit.title} ${hit.snippet}`) && /yahoo|msn|sfgate|chron\.com/i.test(hit.domain)) {
    return "syndication_wrapper";
  }
  const tier = classifySourceTier(hit.url, hit.domain);
  if (tier === "LOW") return "low_tier";
  const blob = `${hit.title} ${hit.snippet}`.toLowerCase();
  const keys = opts.eventKeys.filter((k) => k.length >= 4);
  const hits = keys.filter((k) => blob.includes(k)).length;
  if (keys.length >= 3 && hits < 1) return "unrelated";
  return null;
}

function recordReject(stats: BraveSearchStats, reason: BraveRejectReason) {
  if (reason === "same_family" || reason === "syndication_wrapper") stats.rejectedSyndication += 1;
  else if (reason === "unrelated") stats.rejectedWrongEvent += 1;
  else if (reason === "opinion_editorial" || reason === "junk_aggregator") stats.rejectedOpinionJunk += 1;
  else if (reason === "seen_url") stats.rejectedSeen += 1;
  else stats.rejectedOther += 1;
}

type BraveNewsJson = {
  results?: {
    url?: string;
    title?: string;
    description?: string;
    age?: string;
    page_age?: string;
    meta_url?: { hostname?: string };
  }[];
};

let lastBraveCallAt = 0;

async function braveGet(query: string, country: string, freshness: "pd" | "pw"): Promise<BraveHit[]> {
  const key = process.env.BRAVE_SEARCH_API_KEY || "";
  if (!key) return [];
  const wait = 1100 - (Date.now() - lastBraveCallAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastBraveCallAt = Date.now();
  const url = new URL(BRAVE_NEWS_ENDPOINT);
  url.searchParams.set("q", query.slice(0, 400));
  url.searchParams.set("country", country);
  url.searchParams.set("search_lang", "en");
  url.searchParams.set("freshness", freshness);
  url.searchParams.set("count", "10");
  url.searchParams.set("safesearch", "moderate");
  const response = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "X-Subscription-Token": key,
    },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) return [];
  const json = (await response.json()) as BraveNewsJson;
  return (json.results || [])
    .map((row) => ({
      url: row.url || "",
      domain: hostFromUrl(row.url || "") || row.meta_url?.hostname || "",
      title: row.title || "",
      snippet: row.description || "",
      published: row.page_age || row.age,
      query,
      freshness,
    }))
    .filter((h) => h.url);
}

export async function searchBraveEventCandidates(input: {
  cluster: V2Cluster;
  spine: EventSpine;
  eventKeys: string[];
  seenUrls: Set<string>;
  seenFamilies: Set<string>;
  stats: BraveSearchStats;
}): Promise<BraveHit[]> {
  const queries = buildBraveQueries(input.cluster, input.spine);
  input.stats.invoked = true;
  input.stats.queries = queries;
  if (!queries.length) return [];

  const country = braveCountry(input.cluster);
  const kept: BraveHit[] = [];
  const apply = (hits: BraveHit[]) => {
    input.stats.rawHits += hits.length;
    for (const hit of hits) {
      const reason = filterBraveHit(hit, {
        seenUrls: input.seenUrls,
        seenFamilies: input.seenFamilies,
        eventKeys: input.eventKeys,
      });
      if (reason) {
        recordReject(input.stats, reason);
        continue;
      }
      input.seenUrls.add(normalizeUrl(hit.url));
      input.seenFamilies.add(sourceFamily(hit.url, hit.domain));
      kept.push(hit);
      input.stats.keptCandidates += 1;
      input.stats.newIndependentUrls += 1;
    }
  };

  const first = await braveGet(queries[0], country, "pd");
  input.stats.apiRequests += 1;
  input.stats.freshnessUsed.push("pd");
  apply(first);
  if (!kept.length && input.stats.apiRequests < BRAVE_MAX_QUERIES_PER_EVENT) {
    const week = await braveGet(queries[0], country, "pw");
    input.stats.apiRequests += 1;
    input.stats.freshnessUsed.push("pw");
    apply(week);
  } else if (queries[1] && input.stats.apiRequests < BRAVE_MAX_QUERIES_PER_EVENT && kept.length < 3) {
    const second = await braveGet(queries[1], country, "pd");
    input.stats.apiRequests += 1;
    input.stats.freshnessUsed.push("pd");
    apply(second);
  }
  return kept;
}
