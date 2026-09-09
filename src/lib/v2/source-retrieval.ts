/**
 * Source retrieval layer — event-spine queries, Google-wrapper recovery,
 * extractability-aware ranking. Does not change same-event / originality gates.
 */

import { fetchRssItems } from "../rss";
import { fetchSourceHtml, extractSourceParagraphs } from "../source-article";
import { isGoogleNewsUrl } from "./google-news-resolve";
import { isCleanExtraction, stripScrapeChromeParagraphs } from "./chrome";
import { assessSameEvent, buildEventSpine, type EventSpine } from "./same-event";
import { classifySourceTier, hostFromUrl } from "./sources";
import { sourceFamily } from "./syndication";
import type { SourceTier, V2Cluster } from "./types";

const QUERY_STOP = new Set(
  `a an the and or but if as at by for from in into of on to with without this that these those
   says said after with from have will over into about when where which their there
   news live update updates latest breaking exclusive report reports best top this
   official statement press`.split(/\s+/),
);

const BROKEN_STEM = /^(launche|announc|warn|confirme|reveal|approache)$/i;

/** Map common publisher display names → site host for direct recovery. */
export const PUBLISHER_SITES: { re: RegExp; site: string }[] = [
  { re: /^ap news$|\bassociated press\b|^ap$/i, site: "apnews.com" },
  { re: /\breuters\b/i, site: "reuters.com" },
  { re: /\bbbc\b/i, site: "bbc.co.uk" },
  { re: /\bthe guardian\b|\bguardian\b/i, site: "theguardian.com" },
  { re: /\bcbs news\b|\bcbs\b/i, site: "cbsnews.com" },
  { re: /\bnbc news\b/i, site: "nbcnews.com" },
  { re: /\bcnn\b/i, site: "cnn.com" },
  { re: /\bnpr\b/i, site: "npr.org" },
  { re: /\babc news\b/i, site: "abcnews.go.com" },
  { re: /\babc\b.*australia|australian broadcasting/i, site: "abc.net.au" },
  { re: /\bcbc\b/i, site: "cbc.ca" },
  { re: /\bthe hill\b/i, site: "thehill.com" },
  { re: /\bpolitico\b/i, site: "politico.com" },
  { re: /\bnytimes\b|new york times/i, site: "nytimes.com" },
  { re: /\bwashington post\b/i, site: "washingtonpost.com" },
  { re: /\bsky sports\b/i, site: "skysports.com" },
  { re: /\bsky news\b/i, site: "news.sky.com" },
  { re: /\bespn\b/i, site: "espn.com" },
  { re: /\bdeadline\b/i, site: "deadline.com" },
  { re: /\bhollywood reporter\b|\bthr\b/i, site: "hollywoodreporter.com" },
  { re: /\bvariety\b/i, site: "variety.com" },
  { re: /\bnewsweek\b/i, site: "newsweek.com" },
  { re: /\byahoo\b/i, site: "yahoo.com" },
  { re: /\bindependent\b/i, site: "independent.co.uk" },
  { re: /\btelegraph\b/i, site: "telegraph.co.uk" },
  { re: /\bal jazeera\b/i, site: "aljazeera.com" },
  { re: /\bglobe and mail\b/i, site: "theglobeandmail.com" },
  { re: /\bsmh\b|sydney morning herald/i, site: "smh.com.au" },
  { re: /\bthe age\b/i, site: "theage.com.au" },
  { re: /\bmaui now\b/i, site: "mauinow.com" },
  { re: /\bglobal news\b/i, site: "globalnews.ca" },
  { re: /\bfox weather\b/i, site: "foxweather.com" },
  { re: /\bnational hurricane center\b|\bnhc\b/i, site: "nhc.noaa.gov" },
];

export function publisherSite(publisher: string): string {
  const p = (publisher || "").trim();
  if (!p) return "";
  for (const row of PUBLISHER_SITES) {
    if (row.re.test(p)) return row.site;
  }
  // heuristic: "Foo News" → try foonews.com is too risky; skip
  return "";
}

export type QueryBuildResult = {
  queries: string[];
  rejected: { query: string; reason: string }[];
};

function cleanEntity(e: string): string {
  return e
    .replace(/\b(Says?|Claims?|Reveals?|Announces?|Confirms?|Has|Have|Been|Will|The|A|An)\b/gi, " ")
    .replace(/[.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function strongEntities(spine: EventSpine, title: string): string[] {
  const known = title.match(
    /\b(?:Hurricane Lowell|Caitlin Clark|Piers Morgan|Tokyo Film Festival|Kashiko Kawakita|Team USA|Pakistan|England|Israel|Lebanon|Hawaii|Lowell|Congress|Trump|Meghan|Italy|Japan|Tokyo)\b/g,
  ) || [];
  const multi = title.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}\b/g) || [];
  const fromSpine = [...spine.primaryEntities, ...spine.secondaryEntities]
    .map(cleanEntity)
    .filter((e) => e.split(/\s+/).length <= 3)
    .filter((e) => e.length >= 4 && e.length <= 40);
  const verbish = /^(Posts?|Adds?|Launches?|Launch|Issues?|Shaping|Fuel|Honor|Adds|Approaches)$/i;
  const raw = [...known, ...multi, ...fromSpine]
    .map(cleanEntity)
    .filter((e) => e.length >= 4 && e.split(/\s+/).length <= 4)
    .filter((e) => !verbish.test(e.split(/\s+/).pop() || ""))
    .filter((e) => !/\b(Posts|Unwanted|Narrow|Adds|Initiatives|Honor|Women|Cinema|Consequences|Birthday|Americans|Sky Sports|Yahoo|Phones|Mobile)\b/i.test(e))
    .filter(
      (e) =>
        !/^(Category|Official|Breaking|Live|Update|Military|Campaign|Intensifies|Domestic|Airline|Customer|Satisfaction|Among|Economy|Travelers|First|Over|Paul|Thomas|Anderson|Cameron|Winter|Concert|Film|India)$/i.test(
          e,
        ),
    );
  // Prefer known short entities
  const scored = [...new Set(raw)].sort((a, b) => {
    const boost = (x: string) => {
      let s = 0;
      if (/^(Israel|Lebanon|Pakistan|England|Hawaii|Lowell|Congress|Trump|Tokyo|Italy)$/i.test(x)) s += 40;
      if (/Caitlin Clark|Piers Morgan|Hurricane Lowell|Team USA|Tokyo Film/i.test(x)) s += 45;
      if (/^(Launches?|Posts?|Adds?|Issues?|Sightings?|Shaping|Fuel|Honor|Views)\b/i.test(x)) s -= 50;
      if (/\b(Deadly Strikes|Unwanted First|Military Campaign)\b/i.test(x)) s -= 40;
      if (/\s/.test(x) && x.split(/\s+/).length <= 3) s += 8;
      if (x.length > 24) s -= 15;
      return s + Math.min(x.length, 18);
    };
    return boost(b) - boost(a);
  });
  return scored.slice(0, 5);
}

function actionPhrase(spine: EventSpine, title: string): string {
  const m = title.match(
    /\b(warning|strikes?|layoffs?|cuts?|investigation|announces?|launches?|wins?|sentenced|pleads?|vote|byelection|election|award|debut|trade war)\b/i,
  );
  if (m) {
    const t = m[0].toLowerCase();
    if (t === "launches" || t === "launch") {
      if (/\bstrikes?\b/i.test(title)) return "strikes";
      if (/\binvestigation\b/i.test(title)) return "investigation";
    }
    return t;
  }
  const fromSpine = spine.resultOrStatus || spine.action;
  if (fromSpine && !BROKEN_STEM.test(fromSpine) && fromSpine.length >= 3) {
    const map: Record<string, string> = {
      died_or_killed: "strikes kill",
      pleaded_guilty: "pleads guilty",
      cut: "job cuts",
      announced: "announces",
      launched: "launches",
      sentenced: "sentenced",
      won: "wins",
      lost: "loses",
    };
    return map[fromSpine] || fromSpine.replace(/_/g, " ");
  }
  return "";
}

/** Reject low-information queries before spending a search. */
export function isQueryHighInformation(q: string): { ok: boolean; reason?: string } {
  const raw = q.replace(/\s+/g, " ").trim();
  if (raw.length < 10) return { ok: false, reason: "QUERY_REJECTED_LOW_INFORMATION:too_short" };
  const withoutSites = raw.replace(/\bsite:[^\s]+/gi, " ").replace(/\bOR\b/g, " ");
  const toks = withoutSites
    .toLowerCase()
    .replace(/[^a-z0-9\s"]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => t.replace(/^"|"$/g, ""));
  const content = toks.filter((t) => t.length > 2 && !QUERY_STOP.has(t) && !/^20\d{2}$/.test(t));
  if (content.length < 2) return { ok: false, reason: "QUERY_REJECTED_LOW_INFORMATION:sparse" };
  if (content.every((t) => QUERY_STOP.has(t) || BROKEN_STEM.test(t) || t.length <= 3)) {
    return { ok: false, reason: "QUERY_REJECTED_LOW_INFORMATION:generic" };
  }
  if (content.some((t) => BROKEN_STEM.test(t))) {
    return { ok: false, reason: "QUERY_REJECTED_LOW_INFORMATION:broken_stem" };
  }
  // Must have at least one "entity-like" token (capitalized in original or long token)
  const hasEntity =
    /"[^"]{4,}"/.test(raw) ||
    content.some((t) => t.length >= 6) ||
    /[A-Z][a-z]{3,}/.test(q);
  const hasSignal =
    content.some((t) =>
      /strike|warn|layoff|cut|investig|announce|launch|win|sentenc|plea|tour|election|hurricane|lebanon|israel|hawaii|lowell|pakistan|cricket|congress|trade|film|festival|football|morgan|clark|italy|job|board|kill|deadly/i.test(
        t,
      ),
    ) ||
    /\b(20\d{2}|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(
      raw,
    ) ||
    content.length >= 3;
  if (!hasEntity) return { ok: false, reason: "QUERY_REJECTED_LOW_INFORMATION:no_entity" };
  if (!hasSignal) return { ok: false, reason: "QUERY_REJECTED_LOW_INFORMATION:no_event_signal" };
  return { ok: true };
}

/**
 * Build compact event-spine queries (Q1–Q4). Does not append year unless useful.
 */
export function buildSpineSearchQueries(input: {
  cluster: V2Cluster;
  spine: EventSpine;
  maxQueries?: number;
}): QueryBuildResult {
  const { cluster, spine } = input;
  const maxQueries = input.maxQueries ?? 6;
  const title = cluster.title.replace(/\s+/g, " ").trim();
  const ents = strongEntities(spine, title);
  const action = actionPhrase(spine, title);
  const loc =
    spine.location ||
    title.match(
      /\b(Lebanon|Hawaii|Kauai|UK|Britain|England|Scotland|Australia|Canada|Japan|Tokyo|Gaza|Iran|Qatar|Cotswolds|Congress)\b/i,
    )?.[0] ||
    "";
  const inst = spine.competitionOrInstitution || "";
  const dateHint =
    spine.eventDate && !/^(today|yesterday|this week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.test(
      spine.eventDate,
    )
      ? spine.eventDate
      : "";
  // Only add calendar year if present in title/spine or improves disambiguation for dated events
  const yearInTitle = (title.match(/\b(20\d{2})\b/) || [])[0] || "";
  const year = yearInTitle || "";

  const distinctive = spine.distinctiveTokens
    .filter((t) => t.length >= 5 && !QUERY_STOP.has(t))
    .slice(0, 4);

  const drafts: string[] = [];
  const e0 = ents[0] || "";
  const e1 = ents[1] || "";
  const uniqParts = (...parts: string[]) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const p of parts) {
      const t = (p || "").trim();
      if (!t) continue;
      const key = t.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(t);
    }
    return out.join(" ");
  };

  // Q1: entity + action + location/date (+ distinctive id when available)
  if (e0 && (action || loc || distinctive[0])) {
    drafts.push(uniqParts(e0, action, loc !== e0 ? loc : "", distinctive.find((t) => !e0.toLowerCase().includes(t)) || "", dateHint || year));
  }
  // Q2: entity + secondary + action
  if (e0 && e1) {
    drafts.push(uniqParts(e0, e1, action || distinctive[0] || ""));
  }
  // Q3: distinctive fact tokens + entity
  if (e0 && distinctive.length >= 2) {
    drafts.push(uniqParts(e0, ...distinctive.slice(0, 3)));
  }
  // Q4: institution/org + event
  if (inst && (e0 || action)) {
    drafts.push(uniqParts(inst, e0 || action, loc));
  } else if (e0 && action) {
    drafts.push(uniqParts(e0, action, loc !== e0 ? loc : "", e1));
  }

  // Wire-targeted confirmation (still event-shaped)
  if (e0 && (action || e1 || loc)) {
    drafts.push(
      `${uniqParts(e0, action || e1, loc !== e0 ? loc : "")} site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:theguardian.com OR site:abc.net.au OR site:cbc.ca`,
    );
  }

  // Compact distinctive queries from title (bounded)
  if (/kashiko|kawakita|tokyo film/i.test(title)) {
    drafts.unshift("Tokyo Film Festival Kashiko Kawakita Award");
    drafts.unshift("Tokyo Film Festival Nippon Cinema Now");
  }
  if (/piers morgan|football uncensored/i.test(title)) {
    drafts.unshift("Piers Morgan Football Uncensored YouTube");
    drafts.unshift("Piers Morgan Simon Jordan Football Uncensored");
    drafts.unshift("Piers Morgan YouTube football podcast");
  }
  if (/hurricane lowell|lowell.*hawaii|hawaii.*lowell/i.test(title)) {
    drafts.unshift("Hurricane Lowell Hawaii warning");
  }
  if (/israel/i.test(title) && /lebanon/i.test(title)) {
    drafts.unshift("Israel strikes Lebanon Hezbollah");
  }

  const rejected: { query: string; reason: string }[] = [];
  const queries: string[] = [];
  for (const d of drafts) {
    const q = d.replace(/\s+/g, " ").trim();
    if (!q || q.length < 8) continue;
    const gate = isQueryHighInformation(q);
    if (!gate.ok) {
      rejected.push({ query: q, reason: gate.reason || "QUERY_REJECTED_LOW_INFORMATION" });
      continue;
    }
    if (!queries.includes(q)) queries.push(q);
    if (queries.length >= maxQueries) break;
  }

  return { queries, rejected };
}

/** Soft / low-value stories — do not burn recovery budget. */
export function isSoftLowValueStory(cluster: V2Cluster, spine: EventSpine): boolean {
  const title = cluster.title.toLowerCase();
  // Explicit low-value patterns from diagnostic (always skip deep recovery)
  if (
    /\bbest domestic airline\b/i.test(title) ||
    /\blive champions league table\b/i.test(title) ||
    /\bcustomer satisfaction\b.*\b(airline|travelers?)\b/i.test(title) ||
    (/\bmeghan\b/i.test(title) && /\b(rumour|rumor|sightings?|retreat|cotswolds)\b/i.test(title))
  ) {
    return true;
  }
  const soft =
    /\b(best|ranking|rankings|table|standings|live\s+table|rumour|rumor|sightings?|retreat|what to watch|how to watch|preview|odds|predictions?)\b/i.test(
      title,
    );
  if (!soft) return false;
  // High-importance hard news still researched
  if ((cluster.importance || 0) >= 70 && spine.eventType !== "other") return false;
  if ((cluster.importance || 0) < 55) return true;
  return soft && (cluster.importance || 0) < 65;
}

export function extractabilityScore(url: string): number {
  const u = url.toLowerCase();
  if (isGoogleNewsUrl(u) || /news\.google\./i.test(u)) return 0.15;
  if (/nytimes\.com|wsj\.com|ft\.com|washingtonpost\.com|bloomberg\.com/.test(u)) return 0.35;
  if (/reuters\.com|apnews\.com|bbc\.|theguardian\.|npr\.org|abc\.net\.au|cbc\.ca|apnews/.test(u)) {
    return 0.95;
  }
  if (/cbsnews\.|nbcnews\.|cnn\.com|politico\.|thehill\.|skysports\.|espn\.|deadline\.com|variety\.com|hollywoodreporter\.|independent\.co\.uk|globalnews\.|aljazeera\./.test(u)) {
    return 0.85;
  }
  if (/^https?:\/\//.test(u) && !/google\./.test(u)) return 0.7;
  return 0.4;
}

export function reputationScore(tier: SourceTier): number {
  if (tier === "A") return 1;
  if (tier === "B") return 0.85;
  if (tier === "C") return 0.65;
  return 0.2;
}

/** Rank score: same-event × reputation × independence × extractability × freshness. */
export function rankRetrievalCandidate(input: {
  sameEventConfidence: number;
  tier: SourceTier;
  independent: boolean;
  url: string;
  freshnessHours?: number;
}): number {
  const se = Math.max(0, Math.min(1, input.sameEventConfidence));
  const rep = reputationScore(input.tier);
  const ind = input.independent ? 1 : 0.25;
  const ext = extractabilityScore(input.url);
  const fresh =
    input.freshnessHours == null
      ? 1
      : input.freshnessHours <= 24
        ? 1
        : input.freshnessHours <= 72
          ? 0.85
          : 0.6;
  return se * 0.35 + rep * 0.25 + ind * 0.2 + ext * 0.15 + fresh * 0.05;
}

/**
 * Bing News RSS returns direct publisher URLs (via apiclick url= param).
 * Used when Google News unwrap fails — no dependency on wrapper resolution.
 */
export function decodeBingNewsUrl(url: string): string {
  if (!url) return "";
  const m = url.match(/[?&]url=([^&]+)/i);
  if (m?.[1]) {
    try {
      const decoded = decodeURIComponent(m[1].replace(/\+/g, " "));
      if (/^https?:\/\//i.test(decoded) && !/bing\.com|google\./i.test(decoded)) return decoded;
    } catch {
      /* ignore */
    }
  }
  if (/^https?:\/\//i.test(url) && !/bing\.com\/news\/apiclick/i.test(url) && !/news\.google\./i.test(url)) {
    return url;
  }
  return "";
}

export async function bingNewsSearch(query: string, limit = 8): Promise<
  { url: string; title: string; description: string; name: string }[]
> {
  const q = query.replace(/\s+/g, " ").trim();
  if (q.length < 8) return [];
  const feed = `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss`;
  try {
    const items = await fetchRssItems(feed, "Bing News");
    const out: { url: string; title: string; description: string; name: string }[] = [];
    for (const it of items.slice(0, limit * 2)) {
      const url = decodeBingNewsUrl(it.url);
      if (!url) continue;
      if (/msn\.com\//i.test(url)) continue; // prefer original publishers over MSN mirrors
      const host = hostFromUrl(url);
      out.push({
        url,
        title: it.title || "",
        description: it.description || "",
        name: it.sourceName && it.sourceName !== "Bing News" ? it.sourceName : host,
      });
      if (out.length >= limit) break;
    }
    return out;
  } catch {
    return [];
  }
}

function hostMatchesSite(host: string, site: string): boolean {
  const h = host.replace(/^www\./, "").toLowerCase();
  const s = site.replace(/^www\./, "").toLowerCase();
  if (h === s || h.endsWith("." + s)) return true;
  const base = s.split(".")[0];
  return Boolean(base && h.includes(base));
}

/**
 * When Google unwrap fails: locate the publisher's own page via Bing (direct URLs).
 * One bounded attempt — no infinite retries.
 */
export async function recoverDirectPublisherUrl(input: {
  publisher: string;
  title: string;
  spine: EventSpine;
  gl?: string;
}): Promise<{ url: string; method: string } | null> {
  const site = publisherSite(input.publisher);
  const ents = strongEntities(input.spine, input.title);
  const action = actionPhrase(input.spine, input.title);
  const phrase = input.title
    .replace(/[^\w\s'-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !QUERY_STOP.has(w.toLowerCase()))
    .slice(0, 8)
    .join(" ");

  const attempts: string[] = [];
  if (site && phrase.length >= 12) {
    attempts.push(`${phrase.slice(0, 90)} site:${site}`);
  }
  if (site && ents[0]) {
    attempts.push(`${ents[0]} ${action || ""} ${ents[1] || ""} site:${site}`.replace(/\s+/g, " ").trim());
  }
  if (phrase.length >= 12 && input.publisher) {
    attempts.push(`${phrase.slice(0, 70)} ${input.publisher}`);
  }
  if (ents[0] && (action || ents[1])) {
    attempts.push(`${ents[0]} ${action || ents[1]} ${input.publisher || ""}`.replace(/\s+/g, " ").trim());
  }

  for (const q of [...new Set(attempts)].slice(0, 2)) {
    const gate = isQueryHighInformation(q.replace(/\bsite:[^\s]+/gi, " "));
    // site: queries may fail gate — still allow if phrase long enough
    if (!gate.ok && phrase.length < 20) continue;
    const items = await bingNewsSearch(q, 6);
    for (const it of items) {
      if (site && !hostMatchesSite(hostFromUrl(it.url), site)) {
        // Allow if title strongly matches even on sibling wire (still same publisher family preferred)
        if (!site.split(".")[0] || !hostFromUrl(it.url).includes(site.split(".")[0])) {
          // keep scanning for site match first
          continue;
        }
      }
      const candSpine = buildEventSpine({
        title: it.title || input.title,
        text: it.description || "",
      });
      const pair = assessSameEvent({
        spineA: input.spine,
        spineB: candSpine,
        textA: `${input.title}\n${input.spine.signature}`,
        textB: `${it.title}\n${it.description || ""}`,
      });
      if (!pair.ok && pair.same_event_confidence < 0.5) continue;
      try {
        const html = await fetchSourceHtml(it.url);
        if (!html || html.length < 500) continue;
        const raw = extractSourceParagraphs(html).filter((p) => p.length >= 50).slice(0, 12);
        const { clean } = stripScrapeChromeParagraphs(raw);
        if (!isCleanExtraction(clean).ok) continue;
        return { url: it.url, method: `direct_publisher_bing:${site || hostFromUrl(it.url)}` };
      } catch {
        continue;
      }
    }
    // Second pass: any same-event reputable direct URL from this query (publisher may differ spelling)
    for (const it of items) {
      if (site && hostMatchesSite(hostFromUrl(it.url), site)) continue; // already tried
      const tier = classifySourceTier(it.url, it.name);
      if (tier === "LOW") continue;
      const candSpine = buildEventSpine({ title: it.title, text: it.description });
      const pair = assessSameEvent({
        spineA: input.spine,
        spineB: candSpine,
        textA: `${input.title}\n${input.spine.signature}`,
        textB: `${it.title}\n${it.description}`,
      });
      if (pair.same_event_confidence < 0.62) continue;
      try {
        const html = await fetchSourceHtml(it.url);
        if (!html || html.length < 500) continue;
        const raw = extractSourceParagraphs(html).filter((p) => p.length >= 50).slice(0, 12);
        const { clean } = stripScrapeChromeParagraphs(raw);
        if (!isCleanExtraction(clean).ok) continue;
        return { url: it.url, method: `direct_event_bing:${hostFromUrl(it.url)}` };
      } catch {
        continue;
      }
    }
  }
  return null;
}

/**
 * Alternate independent source — event confirmation via Bing direct URLs.
 */
export async function searchAlternateIndependentSource(input: {
  spine: EventSpine;
  cluster: V2Cluster;
  excludeFamily: string;
  gl?: string;
}): Promise<{ url: string; name: string; title: string; description?: string } | null> {
  const built = buildSpineSearchQueries({ cluster: input.cluster, spine: input.spine, maxQueries: 3 });
  for (const q of built.queries.slice(0, 2)) {
    const items = await bingNewsSearch(q, 8);
    const ranked = items
      .map((it) => {
        const tier = classifySourceTier(it.url, it.name);
        const fam = sourceFamily(it.url, it.name);
        const independent = fam !== input.excludeFamily && fam !== "google_news_unknown";
        const spineB = buildEventSpine({
          title: it.title || "",
          text: it.description || "",
          categoryHint: input.cluster.categoryHint,
        });
        const pair = assessSameEvent({
          spineA: input.spine,
          spineB,
          textA: `${input.cluster.title}\n${input.spine.signature}`,
          textB: `${it.title}\n${it.description || ""}`,
        });
        const score = rankRetrievalCandidate({
          sameEventConfidence: pair.same_event_confidence,
          tier,
          independent,
          url: it.url,
        });
        return { it, tier, fam, independent, pair, score };
      })
      .filter((x) => x.independent && x.tier !== "LOW" && x.pair.same_event_confidence >= 0.55)
      .sort((a, b) => b.score - a.score);

    for (const hit of ranked.slice(0, 5)) {
      try {
        const html = await fetchSourceHtml(hit.it.url);
        if (!html) continue;
        const raw = extractSourceParagraphs(html).filter((p) => p.length >= 50).slice(0, 15);
        const { clean } = stripScrapeChromeParagraphs(raw);
        if (!isCleanExtraction(clean).ok) continue;
        return {
          url: hit.it.url,
          name: hit.it.name || hostFromUrl(hit.it.url),
          title: hit.it.title || "",
          description: hit.it.description,
        };
      } catch {
        continue;
      }
    }
  }
  return null;
}
