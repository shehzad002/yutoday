/**
 * Event-first research: search for evidence about the EVENT, prefer primary sources,
 * fall back when paywall/chrome/wrapper fails. Do not send dirty prose to the writer.
 */

import { fetchRssItems, mapLimit } from "../rss";
import { fetchSourceHtml, extractSourcePassages, type SourcePassage } from "../source-article";
import { googleNewsSearchUrl } from "../google-news";
import { unwrapGoogleNewsToPublisher, isGoogleNewsUrl } from "./google-news-resolve";
import { isCleanExtraction, stripScrapeChromeParagraphs } from "./chrome";
import {
  assessSameEvent,
  buildEventSpine,
  type EventSpine,
  type SameEventAssessment,
} from "./same-event";
import {
  buildSpineSearchQueries,
  isSoftLowValueStory,
  recoverDirectPublisherUrl,
  searchAlternateIndependentSource,
  rankRetrievalCandidate,
  extractabilityScore,
  bingNewsSearch,
} from "./source-retrieval";
import { classifySourceTier, hostFromUrl } from "./sources";
import { countIndependentSources, sourceFamily } from "./syndication";
import type { SourceTier, V2Cluster, V2Claim, V2SourceRef } from "./types";
import {
  emptyBraveStats,
  isBraveSearchEnabled,
  searchBraveEventCandidates,
  shouldInvokeBrave,
  type BraveSearchStats,
} from "./brave-search";
import { buildAtomicFacts, computeFactSupportStats } from "./facts";
import { primeLlmExtraction } from "./llm-extract";

export type ResearchSourceMeta = {
  url: string;
  publisher: string;
  sourceType: "primary" | "news" | "unknown";
  syndicationFamily: string;
  independent: boolean;
  sourceOrigin: "cluster" | "event_search" | "primary_search" | "brave_search";
  paywall?: boolean;
};

export type ResearchPacket = {
  ok: boolean;
  sourcesUsed: V2SourceRef[];
  snippets: string[];
  cleanBySource: { url: string; paras: string[]; passages?: SourcePassage[]; tier: SourceTier; title?: string }[];
  claims: V2Claim[];
  sourceMeta: ResearchSourceMeta[];
  searchQueries: string[];
  sourceSearches: number;
  failure?: string;
  chromeHits?: string[];
  eventSpine?: EventSpine;
  sameEventPairs?: SameEventAssessment[];
  sameEventPass?: number;
  sameEventReject?: number;
  conflictingFacts?: number;
  thirdSourceSearches?: number;
  thirdSourceRecoveries?: number;
  dropReason?: string;
  publisherRecoveries?: number;
  alternateRecoveries?: number;
  queriesRejected?: number;
  softStorySkipped?: boolean;
  /** Diagnostic-only count of failed source extraction attempts by reason. */
  retrievalFailures?: Record<string, number>;
  brave?: BraveSearchStats;
};

const PREFERRED_SCRAPE_HOSTS = [
  "bbc.",
  "reuters.",
  "theguardian.",
  "npr.",
  "apnews.",
  "abc.net.au",
  "cbc.ca",
  "ctvnews.",
  "theglobeandmail.",
  "smh.com.au",
  "theage.com.au",
  "abcnews.go.com",
  "cbsnews.",
  "nbcnews.",
  "cnn.com",
  "politico.",
  "techcrunch.",
  "theverge.",
  "espn.",
  "mlb.com",
  "nba.com",
  "nfl.com",
  "gov.uk",
  "whitehouse.gov",
  "justice.gov",
  "sec.gov",
  "federalreserve.gov",
  "canada.ca",
  "gc.ca",
  "gov.au",
  "nasa.gov",
  "nih.gov",
  "who.int",
];

const HARD_SCRAPE_HOSTS = [
  "axios.com",
  "wsj.com",
  "ft.com",
  "barrons.com",
  "forbes.com",
  "nytimes.com",
  "washingtonpost.com",
  "newyorker.com",
];

const PRIMARY_HOST = /\.gov(\.|$)|\.gov\.uk$|\.gc\.ca$|\.gov\.au$|whitehouse\.gov|sec\.gov|nasa\.gov|nhl\.com|nba\.com|nfl\.com|mlb\.com|premierleague\.com|federalreserve\.gov|justice\.gov|canada\.ca|who\.int|nih\.gov/i;

const EVENT_STOP = new Set(
  `says after with from that this have will over into about when where which their there these those into onto amid amid amid news live update updates latest breaking exclusive report reports`.split(
    /\s+/,
  ),
);

/** Key tokens for same-event relevance (entities + distinctive title words). */
export function eventKeyTokens(cluster: V2Cluster): string[] {
  const ents = (cluster.entities || []).flatMap((e) => e.toLowerCase().split(/\s+/));
  const titleParts = cluster.title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !EVENT_STOP.has(w));
  const multi = (cluster.title.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b/g) || []).map((s) =>
    s.toLowerCase(),
  );
  return [...new Set([...ents, ...titleParts, ...multi])].filter((t) => t.length > 3).slice(0, 24);
}

/** 0–1 score: does this page discuss the same event? */
export function scoreEventRelevance(keys: string[], title: string, text: string): number {
  if (!keys.length) return 0.5;
  const blob = `${title} ${text}`.toLowerCase();
  let hits = 0;
  let weight = 0;
  for (const k of keys) {
    const w = k.includes(" ") ? 2.5 : k.length >= 7 ? 1.5 : 1;
    weight += w;
    if (blob.includes(k)) hits += w;
  }
  return hits / Math.max(weight, 1);
}

export function scrapePreferenceScore(url: string): number {
  const u = url.toLowerCase();
  if (/news\.google\./.test(u)) return -5;
  if (HARD_SCRAPE_HOSTS.some((h) => u.includes(h))) return -3;
  if (PRIMARY_HOST.test(u)) return 8;
  if (PREFERRED_SCRAPE_HOSTS.some((h) => u.includes(h))) return 5;
  return 0;
}

export function clusterResearchPriority(cluster: V2Cluster): number {
  const verificationBoost = (cluster.verifiabilityScore ?? 0) * 2.5;
  const real = cluster.sources.filter((s) => !/news\.google\./i.test(s.url));
  const bestReal = real.length
    ? Math.max(...real.map((s) => scrapePreferenceScore(s.url)), 0)
    : -8;
  const bestAny = Math.max(...cluster.sources.map((s) => scrapePreferenceScore(s.url)), -5);
  const countryBoost = cluster.primaryCountry === "US" ? 0 : 8;
  const multiBoost = real.length >= 2 ? 35 : real.length === 1 ? 18 : cluster.sources.length >= 2 ? 5 : 0;
  const families = new Set(real.map((s) => sourceFamily(s.url, s.name))).size;
  const descBoost = cluster.sources.filter((s) => (s.description || "").length >= 200).length * 4;
  const googleOnlyPenalty = real.length === 0 ? -50 : 0;
  return (
    verificationBoost +
    cluster.importance +
    bestReal * 6 +
    bestAny * 2 +
    countryBoost +
    multiBoost +
    families * 12 +
    descBoost +
    googleOnlyPenalty
  );
}

/** Build event-centric search queries from event spine (not malformed headline fragments). */
export function buildEventSearchQueries(cluster: V2Cluster): string[] {
  const spine = buildEventSpine({
    title: cluster.title,
    text: cluster.sources.map((s) => `${s.title || ""} ${s.description || ""}`).join(" ").slice(0, 2000),
    categoryHint: cluster.categoryHint,
  });
  return buildSpineSearchQueries({ cluster, spine, maxQueries: 6 }).queries;
}

/** Confirmation / third-source queries from spine. */
export function buildConfirmationQueries(cluster: V2Cluster, spine: EventSpine): string[] {
  return buildSpineSearchQueries({ cluster, spine, maxQueries: 3 }).queries;
}

async function resolveArticleUrl(url: string) {
  if (/news\.google\./i.test(url) || isGoogleNewsUrl(url)) {
    const unwrapped = await unwrapGoogleNewsToPublisher(url);
    if (unwrapped && !/news\.google\./i.test(unwrapped)) return unwrapped;
    return ""; // unwrap failed — caller may recover via publisher/title/spine
  }
  return url;
}

type RecoveryStats = {
  publisherRecoveries: number;
  alternateRecoveries: number;
};

type ExtractionFailure =
  | "unwrap_failed"
  | "publisher_recovery_failed"
  | "wrapper_unresolved"
  | "html_empty"
  | "paywall"
  | "chrome_or_thin"
  | "tier_low"
  | "fetch_error";

const MAX_PUBLISHER_RECOVERIES = 3;

function isJunkParagraph(p: string) {
  if (p.length < 50) return true;
  if (/^https?:\/\//i.test(p.trim())) return true;
  const letters = (p.match(/[a-zA-Z]/g) || []).length;
  return letters / Math.max(p.length, 1) < 0.55;
}

/** Keep page-zone provenance attached after chrome cleanup rewrites paragraph text. */
function cleanPassagesFromHtml(html: string) {
  const raw = extractSourcePassages(html).filter((p) => !isJunkParagraph(p.text)).slice(0, 20);
  const { clean, chromeHits } = stripScrapeChromeParagraphs(raw.map((p) => p.text));
  const used = new Set<number>();
  const passages = clean.flatMap((text) => {
    const normalized = text.replace(/\s+/g, " ").trim();
    const index = raw.findIndex(
      (p, i) => !used.has(i) && p.text.replace(/\s+/g, " ").trim() === normalized,
    );
    if (index < 0) return [];
    used.add(index);
    return [{ ...raw[index], text }];
  });
  return { clean, passages, chromeHits };
}

function looksPaywalled(html: string) {
  return /subscribe to (continue|read)|paywall|create (a )?free account to|sign in to continue|already a subscriber/i.test(
    html.slice(0, 8000),
  );
}

function sourceTypeFor(url: string, tier: SourceTier): ResearchSourceMeta["sourceType"] {
  if (PRIMARY_HOST.test(url) || tier === "A") return "primary";
  if (tier === "B" || tier === "C") return "news";
  return "unknown";
}

type Candidate = {
  url: string;
  name: string;
  title?: string;
  description?: string;
  tier: SourceTier;
  origin: ResearchSourceMeta["sourceOrigin"];
};

async function searchEventCandidates(queries: string[], glCountries: string[]): Promise<Candidate[]> {
  const jobs: { url: string; gl: string }[] = [];
  for (const q of queries.slice(0, 6)) {
    for (const gl of glCountries.slice(0, 2)) {
      jobs.push({ url: googleNewsSearchUrl(q, gl, "7d"), gl });
    }
  }
  const batches = await mapLimit(jobs, 6, async (job) => {
    try {
      const items = await fetchRssItems(job.url, "Google News");
      return items.slice(0, 8).map((it) => ({
        url: it.url,
        name: it.sourceName || "search",
        title: it.title,
        description: it.description || "",
        tier: classifySourceTier(it.url, it.sourceName || ""),
        origin: "event_search" as const,
      }));
    } catch {
      return [] as Candidate[];
    }
  });

  // Supplement with Bing News (direct publisher URLs — extractability-first)
  const bingHits = await mapLimit(queries.slice(0, 3), 3, async (q) => {
    try {
      const items = await bingNewsSearch(q, 6);
      return items.map((it) => ({
        url: it.url,
        name: it.name || "bing",
        title: it.title,
        description: it.description || "",
        tier: classifySourceTier(it.url, it.name),
        origin: "event_search" as const,
      }));
    } catch {
      return [] as Candidate[];
    }
  });

  const merged = [...batches.flat(), ...bingHits.flat()];
  const seen = new Set<string>();
  const deduped: Candidate[] = [];
  for (const c of merged) {
    const key = c.url.split("?")[0].toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(c);
  }
  return deduped;
}

async function tryExtract(
  cand: Candidate,
  opts?: {
    spine?: EventSpine;
    gl?: string;
    allowRecovery?: boolean;
    stats?: RecoveryStats;
  },
): Promise<{
  ok: boolean;
  used?: V2SourceRef;
  clean?: string[];
  passages?: SourcePassage[];
  meta?: ResearchSourceMeta;
  chromeHits?: string[];
  paywall?: boolean;
  recoveryMethod?: string;
  failureReason?: ExtractionFailure;
}> {
  try {
    let resolved = await resolveArticleUrl(cand.url);
    let recoveryMethod = "";

    // Google wrapper unwrap failed → recover publisher URL (bounded, no infinite retries)
    if (
      !resolved &&
      opts?.allowRecovery &&
      opts.spine &&
      (/news\.google\./i.test(cand.url) || isGoogleNewsUrl(cand.url)) &&
      (opts.stats?.publisherRecoveries || 0) < MAX_PUBLISHER_RECOVERIES
    ) {
      const recovered = await recoverDirectPublisherUrl({
        publisher: cand.name,
        title: cand.title || "",
        spine: opts.spine,
        gl: opts.gl,
      });
      if (recovered) {
        resolved = recovered.url;
        recoveryMethod = recovered.method;
        if (opts.stats) opts.stats.publisherRecoveries += 1;
      }
    }

    if (!resolved) {
      return {
        ok: false,
        failureReason:
          /news\.google\./i.test(cand.url) || isGoogleNewsUrl(cand.url)
            ? opts?.allowRecovery
              ? "publisher_recovery_failed"
              : "unwrap_failed"
            : "wrapper_unresolved",
      };
    }
    if (/news\.google\./i.test(resolved) || isGoogleNewsUrl(resolved)) {
      return { ok: false, failureReason: "wrapper_unresolved" };
    }

    const html = await fetchSourceHtml(resolved);
    if (!html) return { ok: false, failureReason: "html_empty" };
    if (looksPaywalled(html) && html.length < 15000) {
      return {
        ok: false,
        paywall: true,
        recoveryMethod: recoveryMethod || undefined,
        meta: {
          url: resolved,
          publisher: cand.name,
          sourceType: sourceTypeFor(resolved, cand.tier),
          syndicationFamily: sourceFamily(resolved, cand.name),
          independent: true,
          sourceOrigin: cand.origin,
          paywall: true,
        },
        failureReason: "paywall",
      };
    }

    const { clean, passages, chromeHits } = cleanPassagesFromHtml(html);
    const check = isCleanExtraction(clean);
    if (!check.ok) return { ok: false, chromeHits, failureReason: "chrome_or_thin" };

    const tier =
      classifySourceTier(resolved, cand.name) !== "LOW"
        ? classifySourceTier(resolved, cand.name)
        : cand.tier;
    if (tier === "LOW" && !PRIMARY_HOST.test(resolved)) {
      return { ok: false, failureReason: "tier_low" };
    }

    const fam = sourceFamily(resolved, cand.name);
    return {
      ok: true,
      recoveryMethod: recoveryMethod || undefined,
      used: {
        url: resolved,
        name: cand.name || hostFromUrl(resolved),
        tier: PRIMARY_HOST.test(resolved) ? "A" : tier,
        title: cand.title,
      },
      clean: check.clean,
      passages,
      meta: {
        url: resolved,
        publisher: cand.name,
        sourceType: sourceTypeFor(resolved, tier),
        syndicationFamily: fam,
        independent: true,
        sourceOrigin: cand.origin,
      },
      chromeHits,
    };
  } catch {
    return { ok: false, failureReason: "fetch_error" };
  }
}

/**
 * Research the EVENT: primary search + independent news search + cluster URLs as seeds.
 */
function peekVerifiedMultiCore(
  cluster: V2Cluster,
  cleanBySource: ResearchPacket["cleanBySource"],
): number {
  if (cleanBySource.length < 2) return 0;
  const named = cluster.title.match(/[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}/g) || [];
  const facts = buildAtomicFacts({
    eventTitle: cluster.title,
    eventEntities: [...new Set(named)].filter((e) => e.length >= 3).slice(0, 12),
    cleanBySource,
  });
  return computeFactSupportStats(facts, new Set(cleanBySource.map((s) => s.url))).verifiedMultiSupportedCoreFacts;
}

export async function researchCluster(
  cluster: V2Cluster,
  opts?: { brave?: boolean },
): Promise<ResearchPacket> {
  const clusterSpine = buildEventSpine({
    title: cluster.title,
    text: cluster.sources.map((s) => `${s.title || ""} ${s.description || ""}`).join(" ").slice(0, 2000),
    categoryHint: cluster.categoryHint,
  });

  const emptyPacket = (extra: Partial<ResearchPacket>): ResearchPacket => ({
    ok: false,
    sourcesUsed: [],
    snippets: [],
    cleanBySource: [],
    claims: [],
    sourceMeta: [],
    searchQueries: [],
    sourceSearches: 0,
    eventSpine: clusterSpine,
    sameEventPairs: [],
    sameEventPass: 0,
    sameEventReject: 0,
    conflictingFacts: 0,
    publisherRecoveries: 0,
    alternateRecoveries: 0,
    queriesRejected: 0,
    retrievalFailures: {},
    ...extra,
    brave: extra.brave || emptyBraveStats(isBraveSearchEnabled(opts?.brave)),
  });

  // Soft / low-value stories — do not burn recovery budget
  if (isSoftLowValueStory(cluster, clusterSpine)) {
    return emptyPacket({
      failure: "HOLD_SOFT_STORY",
      dropReason: "SOFT_LOW_VALUE_STORY",
      softStorySkipped: true,
    });
  }

  const built = buildSpineSearchQueries({ cluster, spine: clusterSpine, maxQueries: 6 });
  const searchQueries = [...built.queries];
  const queriesRejected = built.rejected.length;
  for (const r of built.rejected) {
    console.log(`[research] ${r.reason} query=${JSON.stringify(r.query)}`);
  }

  const gl =
    cluster.primaryCountry === "UK"
      ? ["GB", "US"]
      : cluster.primaryCountry === "CA"
        ? ["CA", "US"]
        : cluster.primaryCountry === "AU"
          ? ["AU", "US"]
          : ["US", "GB"];

  const recoveryStats: RecoveryStats = { publisherRecoveries: 0, alternateRecoveries: 0 };
  // Deeper recovery only for worthwhile events
  const allowRecovery = (cluster.importance || 0) >= 50;
  const braveEnabled = isBraveSearchEnabled(opts?.brave);
  const braveStats = emptyBraveStats(braveEnabled);

  const clusterCands: Candidate[] = cluster.sources
    // Prefer real publisher URLs; keep Google wrappers as recovery seeds (publisher+title)
    .filter((s) => !/news\.google\./i.test(s.url) || (s.description || "").length >= 80 || s.tier !== "LOW")
    .map((s) => ({
      url: s.url,
      name: s.name,
      title: s.title || cluster.title,
      description: s.description,
      tier: s.tier === "LOW" && !/news\.google\./i.test(s.url) ? "C" : s.tier === "LOW" ? "C" : s.tier,
      origin: "cluster" as const,
    }));

  let sourceSearches = searchQueries.length;
  const searched = await searchEventCandidates(searchQueries, gl);
  sourceSearches += searched.length;

  const eventKeys = eventKeyTokens(cluster);

  // Rank by extractability-aware score. Prefer cluster seeds unless they are weak C-tier
  // and a direct high-extractability search hit clearly covers the same event.
  const pooled = [...clusterCands, ...searched].sort((a, b) => {
    const weakCluster = (c: Candidate) =>
      c.origin === "cluster" && (c.tier === "C" || extractabilityScore(c.url) < 0.5);
    const strongDirect = (c: Candidate) =>
      c.origin === "event_search" &&
      extractabilityScore(c.url) >= 0.7 &&
      c.tier !== "LOW" &&
      scoreEventRelevance(eventKeys, c.title || "", c.description || "") >= 0.2;

    if (a.origin === "cluster" && b.origin !== "cluster") {
      if (weakCluster(a) && strongDirect(b)) return 1;
      return -1;
    }
    if (b.origin === "cluster" && a.origin !== "cluster") {
      if (weakCluster(b) && strongDirect(a)) return -1;
      return 1;
    }
    const ra = scoreEventRelevance(eventKeys, a.title || "", a.description || "");
    const rb = scoreEventRelevance(eventKeys, b.title || "", b.description || "");
    const scoreA = rankRetrievalCandidate({
      sameEventConfidence: ra,
      tier: a.tier,
      independent: true,
      url: a.url,
    });
    const scoreB = rankRetrievalCandidate({
      sameEventConfidence: rb,
      tier: b.tier,
      independent: true,
      url: b.url,
    });
    if (Math.abs(scoreB - scoreA) > 0.04) return scoreB - scoreA;
    return extractabilityScore(b.url) - extractabilityScore(a.url);
  });

  const sourcesUsed: V2SourceRef[] = [];
  const claims: V2Claim[] = [];
  const cleanBySource: ResearchPacket["cleanBySource"] = [];
  const collected: string[] = [];
  const sourceMeta: ResearchSourceMeta[] = [];
  const allChrome: string[] = [];
  const seenFamily = new Set<string>();
  const seenUrl = new Set<string>();
  const sameEventPairs: SameEventAssessment[] = [];
  let paywallSkips = 0;
  let offTopicSkips = 0;
  let sameEventReject = 0;
  let sameEventPass = 0;
  let conflictingFacts = 0;
  const retrievalFailures: Record<string, number> = {};
  const recordRetrievalFailure = (reason?: ExtractionFailure) => {
    if (reason) retrievalFailures[reason] = (retrievalFailures[reason] || 0) + 1;
  };
  let anchorSpine: EventSpine | null = null;
  let anchorText = "";
  let anchorFromCluster = false;

  for (const cand of pooled.slice(0, 28)) {
    const famHint = sourceFamily(cand.url, cand.name);
    if (seenFamily.has(famHint) && famHint !== "google_news_unknown") continue;

    const isClusterSeed = cand.origin === "cluster";
    const titleRel = scoreEventRelevance(eventKeys, cand.title || "", "");
    if (
      !isClusterSeed &&
      titleRel < 0.12 &&
      !PRIMARY_HOST.test(cand.url) &&
      cand.origin === "event_search"
    ) {
      offTopicSkips += 1;
      continue;
    }

    const extracted = await tryExtract(cand, {
      spine: clusterSpine,
      gl: gl[0],
      allowRecovery,
      stats: recoveryStats,
    });
    // Do NOT use RSS description as full research evidence.
    if (extracted.paywall && !extracted.ok) {
      paywallSkips += 1;
      if (extracted.meta) sourceMeta.push(extracted.meta);
      continue;
    }
    if (!extracted.ok || !extracted.used || !extracted.clean || !extracted.meta) {
      recordRetrievalFailure(extracted.failureReason);
      if (extracted.chromeHits?.length) allChrome.push(...extracted.chromeHits);
      continue;
    }
    const used = extracted.used;
    const cleanParas = extracted.clean;
    const cleanPassages = extracted.passages || [];
    const meta = extracted.meta;

    const fam = meta.syndicationFamily;
    if (seenFamily.has(fam)) continue;
    if (seenUrl.has(used.url)) continue;

    const pageText = cleanParas.join(" ");
    const pageTitle = used.title || cand.title || "";
    const rel = scoreEventRelevance(eventKeys, pageTitle, pageText.slice(0, 2500));
    const relFloor = isClusterSeed ? 0.08 : 0.16;
    if (rel < relFloor) {
      offTopicSkips += 1;
      continue;
    }

    const candSpine = buildEventSpine({
      title: pageTitle || cluster.title,
      text: pageText.slice(0, 3500),
      categoryHint: cluster.categoryHint,
    });

    if (!anchorSpine) {
      const vsCluster = assessSameEvent({
        spineA: clusterSpine,
        spineB: candSpine,
        textA: `${cluster.title}\n${clusterSpine.signature}`,
        textB: `${pageTitle}\n${pageText.slice(0, 2500)}`,
      });
      vsCluster.pairKind = "vs_cluster";
      vsCluster.titleA = cluster.title;
      vsCluster.titleB = pageTitle;
      if (!isClusterSeed) {
        const clusterEnts = (cluster.title.match(/\b[A-Z][A-Za-z0-9&.'-]{2,}(?:\s+[A-Z][A-Za-z0-9&.'-]{2,}){0,3}\b/g) || [])
          .map((e) => e.toLowerCase())
          .filter((e) => e.length >= 4)
          .filter((e) => !/^(says|claims|reveals|israeli|strikes)$/i.test(e));
        const pageBlob = `${pageTitle} ${pageText.slice(0, 2000)}`.toLowerCase();
        const multiWord = clusterEnts.filter((e) => e.includes(" "));
        const required = multiWord.length ? multiWord : clusterEnts.filter((e) => e.length >= 6);
        const sharedEnt = required.some((e) => pageBlob.includes(e));
        const place =
          cluster.title.match(
            /\b(Lebanon|Gaza|Israel|Ukraine|Taiwan|Iran|Qatar|Sydney|Melbourne|London|Monza|Scotland|Canada|Australia|Hawaii|Kauai)\b/i,
          )?.[0];
        const placeOk = !place || pageBlob.includes(place.toLowerCase());
        if ((!sharedEnt && required.length > 0 && !PRIMARY_HOST.test(used.url)) || !placeOk) {
          vsCluster.ok = false;
          vsCluster.reason = "RESEARCH_MORE:same_event_low_confidence";
          vsCluster.same_event_conflicts = [
            ...(vsCluster.same_event_conflicts || []),
            !placeOk ? "cluster_place_mismatch" : "cluster_entity_missing_in_page",
          ];
          vsCluster.same_event_confidence = Math.min(vsCluster.same_event_confidence, 0.4);
        }
      }
      sameEventPairs.push(vsCluster);
      if (!isClusterSeed && !vsCluster.ok) {
        sameEventReject += 1;
        if (vsCluster.reason === "CONFLICTING_FACTS") conflictingFacts += 1;
        offTopicSkips += 1;
        continue;
      }
      if (vsCluster.ok) sameEventPass += 1;
      else if (isClusterSeed) sameEventPass += 1;
      anchorSpine = candSpine;
      anchorText = `${pageTitle}\n${pageText.slice(0, 2500)}`;
      anchorFromCluster = isClusterSeed;
    } else {
      const pair = assessSameEvent({
        spineA: anchorSpine,
        spineB: candSpine,
        textA: anchorText,
        textB: `${pageTitle}\n${pageText.slice(0, 2500)}`,
      });
      pair.pairKind = "vs_anchor";
      pair.titleA = cleanBySource[0]?.title || cluster.title;
      pair.titleB = pageTitle;
      // If page-anchor pairing is noisy but the candidate clearly matches the original
      // cluster event, accept via cluster confirmation (retrieval pairing, not gate change).
      if (!pair.ok && anchorFromCluster && pair.same_event_confidence >= 0.5) {
        const vsCluster = assessSameEvent({
          spineA: clusterSpine,
          spineB: candSpine,
          textA: `${cluster.title}\n${clusterSpine.signature}`,
          textB: `${pageTitle}\n${pageText.slice(0, 2500)}`,
        });
        if (vsCluster.ok) {
          pair.ok = true;
          pair.reason = "same_event:cluster_confirm";
          pair.same_event_confidence = Math.max(pair.same_event_confidence, vsCluster.same_event_confidence);
          pair.same_event_evidence = [
            ...(pair.same_event_evidence || []),
            "cluster_confirm_after_noisy_anchor",
            ...(vsCluster.same_event_evidence || []),
          ];
        }
      }
      sameEventPairs.push(pair);
      if (!pair.ok) {
        sameEventReject += 1;
        if (pair.reason === "CONFLICTING_FACTS") conflictingFacts += 1;
        offTopicSkips += 1;
        continue;
      }
      sameEventPass += 1;
    }

    const newText = pageText.slice(0, 1200).toLowerCase();
    let syndicatedCopy = false;
    for (const prev of cleanBySource) {
      const prevText = prev.paras.join(" ").slice(0, 1200).toLowerCase();
      const a = new Set(newText.split(/\s+/).filter((w) => w.length > 4));
      const b = new Set(prevText.split(/\s+/).filter((w) => w.length > 4));
      let o = 0;
      for (const x of a) if (b.has(x)) o += 1;
      const jac = o / (a.size + b.size - o || 1);
      if (jac >= 0.72) {
        syndicatedCopy = true;
        break;
      }
    }
    if (syndicatedCopy) {
      meta.independent = false;
      sourceMeta.push(meta);
      continue;
    }

    seenFamily.add(fam);
    seenUrl.add(used.url);
    sourcesUsed.push(used);
    cleanBySource.push({
      url: used.url,
      paras: cleanParas,
      passages: cleanPassages,
      tier: used.tier,
      title: used.title,
    });
    collected.push(...cleanParas);
    sourceMeta.push(meta);
    for (const p of cleanParas.slice(0, 6)) {
      claims.push({
        claim: p.slice(0, 240),
        sourceUrls: [used.url],
        confidence: used.tier === "A" ? "high" : used.tier === "B" ? "medium" : "low",
      });
    }

    const indie = countIndependentSources(sourcesUsed);
    if (indie.independentSourceCount >= 2 && collected.join(" ").length >= 400) {
      break;
    }
  }

  let thirdSourceSearches = 0;
  let thirdSourceRecoveries = 0;

  // Bounded confirmation / alternate recovery when we have anchor but lack second independent page
  if (sourcesUsed.length === 1 && anchorSpine && (cluster.importance || 0) >= 40) {
    const confirmQs = buildConfirmationQueries(cluster, anchorSpine);
    if (confirmQs.length) {
      thirdSourceSearches = confirmQs.length;
      const extra = await searchEventCandidates(confirmQs, gl.slice(0, 1));
      sourceSearches += extra.length;
      searchQueries.push(...confirmQs);
      const ranked = [...extra].sort(
        (a, b) =>
          rankRetrievalCandidate({
            sameEventConfidence: scoreEventRelevance(eventKeys, b.title || "", b.description || ""),
            tier: b.tier,
            independent: true,
            url: b.url,
          }) -
          rankRetrievalCandidate({
            sameEventConfidence: scoreEventRelevance(eventKeys, a.title || "", a.description || ""),
            tier: a.tier,
            independent: true,
            url: a.url,
          }),
      );
      for (const cand of ranked.slice(0, 14)) {
        const famHint = sourceFamily(cand.url, cand.name);
        if (seenFamily.has(famHint) && famHint !== "google_news_unknown") continue;
        const extracted = await tryExtract(cand, {
          spine: anchorSpine,
          gl: gl[0],
          allowRecovery,
          stats: recoveryStats,
        });
        if (!extracted.ok || !extracted.used || !extracted.clean || !extracted.meta) {
          recordRetrievalFailure(extracted.failureReason);
          continue;
        }
        if (seenUrl.has(extracted.used.url)) continue;
        const pageText = extracted.clean.join(" ");
        const pageTitle = extracted.used.title || cand.title || "";
        const candSpine = buildEventSpine({
          title: pageTitle || cluster.title,
          text: pageText.slice(0, 3500),
          categoryHint: cluster.categoryHint,
        });
        const pair = assessSameEvent({
          spineA: anchorSpine,
          spineB: candSpine,
          textA: anchorText,
          textB: `${pageTitle}\n${pageText.slice(0, 2500)}`,
        });
        pair.pairKind = "vs_anchor";
        pair.titleA = cleanBySource[0]?.title || cluster.title;
        pair.titleB = pageTitle;
        sameEventPairs.push(pair);
        if (!pair.ok) {
          sameEventReject += 1;
          if (pair.reason === "CONFLICTING_FACTS") conflictingFacts += 1;
          continue;
        }
        const newText = pageText.slice(0, 1200).toLowerCase();
        let syndicatedCopy = false;
        for (const prev of cleanBySource) {
          const prevText = prev.paras.join(" ").slice(0, 1200).toLowerCase();
          const a = new Set(newText.split(/\s+/).filter((w) => w.length > 4));
          const b = new Set(prevText.split(/\s+/).filter((w) => w.length > 4));
          let o = 0;
          for (const x of a) if (b.has(x)) o += 1;
          if (o / (a.size + b.size - o || 1) >= 0.72) {
            syndicatedCopy = true;
            break;
          }
        }
        if (syndicatedCopy) continue;

        const fam = extracted.meta.syndicationFamily;
        seenFamily.add(fam);
        seenUrl.add(extracted.used.url);
        sameEventPass += 1;
        thirdSourceRecoveries += 1;
        sourcesUsed.push(extracted.used);
        cleanBySource.push({
          url: extracted.used.url,
          paras: extracted.clean,
          passages: extracted.passages || [],
          tier: extracted.used.tier,
          title: extracted.used.title,
        });
        collected.push(...extracted.clean);
        sourceMeta.push(extracted.meta);
        break;
      }
    }

    // If still missing second source: alternate independent confirmation (event, not one URL)
    if (sourcesUsed.length === 1 && allowRecovery) {
      const excludeFam = sourceMeta[0]?.syndicationFamily || sourceFamily(sourcesUsed[0].url, sourcesUsed[0].name);
      const alt = await searchAlternateIndependentSource({
        spine: anchorSpine,
        cluster,
        excludeFamily: excludeFam,
        gl: gl[0],
      });
      thirdSourceSearches += 1;
      if (alt && !seenUrl.has(alt.url)) {
        const pageTitle = alt.title;
        // Already extracted cleanly inside searchAlternateIndependentSource
        try {
          const html = await fetchSourceHtml(alt.url);
          if (html) {
            const { clean, passages } = cleanPassagesFromHtml(html);
            const check = isCleanExtraction(clean);
            if (check.ok) {
              const tier = classifySourceTier(alt.url, alt.name);
              if (tier !== "LOW" || PRIMARY_HOST.test(alt.url)) {
                const candSpine = buildEventSpine({
                  title: pageTitle || cluster.title,
                  text: check.clean.join(" ").slice(0, 3500),
                  categoryHint: cluster.categoryHint,
                });
                const pair = assessSameEvent({
                  spineA: anchorSpine,
                  spineB: candSpine,
                  textA: anchorText,
                  textB: `${pageTitle}\n${check.clean.join(" ").slice(0, 2500)}`,
                });
                pair.pairKind = "vs_anchor";
                pair.titleA = cleanBySource[0]?.title || cluster.title;
                pair.titleB = pageTitle;
                sameEventPairs.push(pair);
                if (pair.ok) {
                  const fam = sourceFamily(alt.url, alt.name);
                  if (!seenFamily.has(fam)) {
                    seenFamily.add(fam);
                    seenUrl.add(alt.url);
                    sameEventPass += 1;
                    thirdSourceRecoveries += 1;
                    recoveryStats.alternateRecoveries += 1;
                    const used: V2SourceRef = {
                      url: alt.url,
                      name: alt.name,
                      tier: PRIMARY_HOST.test(alt.url) ? "A" : tier,
                      title: pageTitle,
                    };
                    sourcesUsed.push(used);
                    cleanBySource.push({
                      url: alt.url,
                      paras: check.clean,
                      passages,
                      tier: used.tier,
                      title: pageTitle,
                    });
                    collected.push(...check.clean);
                    sourceMeta.push({
                      url: alt.url,
                      publisher: alt.name,
                      sourceType: sourceTypeFor(alt.url, tier),
                      syndicationFamily: fam,
                      independent: true,
                      sourceOrigin: "event_search",
                    });
                  }
                } else {
                  sameEventReject += 1;
                  if (pair.reason === "CONFLICTING_FACTS") conflictingFacts += 1;
                }
              }
            }
          }
        } catch {
          /* abandon */
        }
      }
    }
  }

  const verifiedPeek =
    braveEnabled && sourcesUsed.length >= 2 ? peekVerifiedMultiCore(cluster, cleanBySource) : undefined;
  const braveNeed = shouldInvokeBrave({
    importance: cluster.importance || 0,
    independentFamilies: countIndependentSources(sourcesUsed).independentSourceCount,
    sourcesUsed: sourcesUsed.length,
    sameEventReject,
    verifiedMultiCore: verifiedPeek,
  });
  if (braveEnabled && braveNeed.ok) {
    braveStats.reason = braveNeed.reason;
    try {
      const braveHits = await searchBraveEventCandidates({
        cluster,
        spine: anchorSpine || clusterSpine,
        eventKeys,
        seenUrls: new Set(seenUrl),
        seenFamilies: new Set(seenFamily),
        stats: braveStats,
      });
      for (const hit of braveHits) {
        if (sourcesUsed.length >= 2 && (verifiedPeek ?? 0) > 0 && sameEventReject === 0) break;
        if (seenUrl.has(hit.url) || seenFamily.has(sourceFamily(hit.url, hit.domain))) continue;
        const cand: Candidate = {
          url: hit.url,
          name: hit.domain,
          title: hit.title,
          description: hit.snippet,
          tier: classifySourceTier(hit.url, hit.domain),
          origin: "brave_search",
        };
        const extracted = await tryExtract(cand, {
          spine: anchorSpine || clusterSpine,
          gl: gl[0],
          allowRecovery,
          stats: recoveryStats,
        });
        if (!extracted.ok || !extracted.used || !extracted.clean || !extracted.meta) {
          recordRetrievalFailure(extracted.failureReason);
          continue;
        }
        const pageText = extracted.clean.join(" ");
        const pageTitle = extracted.used.title || hit.title || "";
        const rel = scoreEventRelevance(eventKeys, pageTitle, pageText.slice(0, 2500));
        if (rel < 0.16) {
          braveStats.rejectedWrongEvent += 1;
          continue;
        }
        const candSpine = buildEventSpine({
          title: pageTitle || cluster.title,
          text: pageText.slice(0, 3500),
          categoryHint: cluster.categoryHint,
        });
        if (anchorSpine) {
          const pair = assessSameEvent({
            spineA: anchorSpine,
            spineB: candSpine,
            textA: anchorText,
            textB: `${pageTitle}\n${pageText.slice(0, 2500)}`,
          });
          pair.pairKind = "vs_anchor";
          pair.titleA = cleanBySource[0]?.title || cluster.title;
          pair.titleB = pageTitle;
          sameEventPairs.push(pair);
          if (!pair.ok) {
            sameEventReject += 1;
            braveStats.rejectedWrongEvent += 1;
            if (pair.reason === "CONFLICTING_FACTS") conflictingFacts += 1;
            continue;
          }
          sameEventPass += 1;
        } else {
          anchorSpine = candSpine;
          anchorText = `${pageTitle}\n${pageText.slice(0, 2500)}`;
          sameEventPass += 1;
        }
        const newText = pageText.slice(0, 1200).toLowerCase();
        let syndicatedCopy = false;
        for (const prev of cleanBySource) {
          const prevText = prev.paras.join(" ").slice(0, 1200).toLowerCase();
          const a = new Set(newText.split(/\s+/).filter((w) => w.length > 4));
          const b = new Set(prevText.split(/\s+/).filter((w) => w.length > 4));
          let o = 0;
          for (const x of a) if (b.has(x)) o += 1;
          if (o / (a.size + b.size - o || 1) >= 0.72) {
            syndicatedCopy = true;
            break;
          }
        }
        if (syndicatedCopy) {
          extracted.meta.independent = false;
          braveStats.rejectedSyndication += 1;
          sourceMeta.push(extracted.meta);
          continue;
        }
        const fam = extracted.meta.syndicationFamily;
        if (seenFamily.has(fam)) {
          braveStats.rejectedSyndication += 1;
          continue;
        }
        seenFamily.add(fam);
        seenUrl.add(extracted.used.url);
        extracted.meta.sourceOrigin = "brave_search";
        sourcesUsed.push(extracted.used);
        cleanBySource.push({
          url: extracted.used.url,
          paras: extracted.clean,
          passages: extracted.passages || [],
          tier: extracted.used.tier,
          title: extracted.used.title,
        });
        collected.push(...extracted.clean);
        sourceMeta.push(extracted.meta);
        recoveryStats.alternateRecoveries += 1;
      }
    } catch {
      /* Brave is optional; existing packet stands */
    }
  } else if (braveEnabled) {
    braveStats.reason = braveNeed.reason;
  }

  const dropReason = (() => {
    if (sourcesUsed.length >= 2 && sameEventPass >= 1) return undefined;
    if (conflictingFacts > 0) return "CONFLICTING_FACTS";
    if (sourcesUsed.length >= 1 && sameEventReject > 0 && sourcesUsed.length < 2) {
      return "SAME_EVENT_SECOND_REJECTED";
    }
    if (sourcesUsed.length === 1) return "NO_SECOND_CANDIDATE_REACHED_MERGE";
    if (paywallSkips) return "PAYWALL";
    if (offTopicSkips) return "SECOND_SOURCE_OFF_TOPIC";
    return "HOLD_NEED_MORE_SOURCES";
  })();

  const baseMeta = {
    eventSpine: anchorSpine || clusterSpine,
    sameEventPairs,
    sameEventPass,
    sameEventReject,
    conflictingFacts,
    chromeHits: [...new Set(allChrome)],
    thirdSourceSearches,
    thirdSourceRecoveries,
    publisherRecoveries: recoveryStats.publisherRecoveries,
    alternateRecoveries: recoveryStats.alternateRecoveries,
    queriesRejected,
    softStorySkipped: false,
    retrievalFailures,
    dropReason,
    brave: braveStats,
  };

  // Independence is judged on the copy itself: two outlets running one wire
  // story are a single witness however different their domains look.
  // Fact extraction is synchronous everywhere downstream, so the model is
  // consulted here, once per source, and every later pass reads the cache.
  await primeLlmExtraction(cleanBySource.map((block) => block.paras.join("\n\n")));

  const indie = countIndependentSources(
    sourcesUsed.map((s) => ({
      ...s,
      text: cleanBySource.find((c) => c.url === s.url)?.paras.join(" ").slice(0, 600),
    })),
  );
  const hasPrimary = sourcesUsed.some((s) => s.tier === "A" || PRIMARY_HOST.test(s.url));
  const publisherPages = cleanBySource.filter((s) => !/news\.google\./i.test(s.url)).length;
  const twoIndependent = indie.independentSourceCount >= 2 && sourcesUsed.length >= 2;
  const primaryPlusIndependent =
    hasPrimary && indie.independentSourceCount >= 2 && sourcesUsed.length >= 2;

  if (publisherPages < 1) {
    return {
      ok: false,
      sourcesUsed,
      snippets: collected,
      cleanBySource,
      claims,
      sourceMeta,
      searchQueries,
      sourceSearches,
      failure: "HOLD_NEED_MORE_SOURCES:no_publisher_page",
      ...baseMeta,
      dropReason: "NO_PUBLISHER_PAGE",
    };
  }

  if (conflictingFacts > 0 && sourcesUsed.length < 2) {
    return {
      ok: false,
      sourcesUsed,
      snippets: collected,
      cleanBySource,
      claims,
      sourceMeta,
      searchQueries,
      sourceSearches,
      failure: "CONFLICTING_FACTS",
      ...baseMeta,
    };
  }

  if (!twoIndependent && !primaryPlusIndependent) {
    return {
      ok: false,
      sourcesUsed,
      snippets: collected,
      cleanBySource,
      claims,
      sourceMeta,
      searchQueries,
      sourceSearches,
      failure: paywallSkips
        ? "HOLD_NEED_MORE_SOURCES:paywall"
        : sameEventReject
          ? "RESEARCH_MORE:same_event"
          : offTopicSkips
            ? "HOLD_NEED_MORE_SOURCES:off_topic"
            : "HOLD_NEED_MORE_SOURCES",
      ...baseMeta,
    };
  }

  if (sourcesUsed.length >= 2 && sameEventPass < 1) {
    return {
      ok: false,
      sourcesUsed,
      snippets: collected,
      cleanBySource,
      claims,
      sourceMeta,
      searchQueries,
      sourceSearches,
      failure: "RESEARCH_MORE:same_event",
      ...baseMeta,
      dropReason: "SAME_EVENT_SECOND_REJECTED",
    };
  }

  if (collected.join(" ").length < 280) {
    return {
      ok: false,
      sourcesUsed,
      snippets: collected,
      cleanBySource,
      claims,
      sourceMeta,
      searchQueries,
      sourceSearches,
      failure: "insufficient_scraped_facts",
      ...baseMeta,
      dropReason: "SOURCE_TOO_THIN",
    };
  }

  return {
    ok: true,
    sourcesUsed,
    snippets: collected,
    cleanBySource,
    claims,
    sourceMeta,
    searchQueries,
    sourceSearches,
    ...baseMeta,
    dropReason: undefined,
  };
}
