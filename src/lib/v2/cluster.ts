import { createHash } from "crypto";
import { canonicalizeUrl, isNearDuplicateTitle, normalizeHeadline, titleTokens } from "../dedupe";
import type { DiscoveredNewsItem } from "../types";
import { classifyStoryCountry, passesCountryFilter } from "./country";
import { scoreImportance, passesImportance } from "./importance";
import { assessOpinionSource } from "./opinion";
import { bestTier, classifySourceTier, sourcePassesGate } from "./sources";
import { countIndependentSources } from "./syndication";
import { assessVerifiability } from "./verifiability";
import type { V2Cluster, V2SourceRef } from "./types";

function clusterIdFromTitle(title: string) {
  const norm = normalizeHeadline(title).slice(0, 120);
  return `c_${createHash("sha1").update(norm).digest("hex").slice(0, 16)}`;
}

function entityHints(title: string) {
  const tokens = titleTokens(title);
  return tokens.filter((t) => t.length >= 4).slice(0, 12);
}

function jaccardTokens(a: string[], b: string[]) {
  const A = new Set(a);
  const B = new Set(b);
  let o = 0;
  for (const x of A) if (B.has(x)) o += 1;
  return o / (A.size + B.size - o || 1);
}

function sharedProperNouns(a: string, b: string) {
  const prop = (t: string) => {
    const multi = t.match(/\b[A-Z][A-Za-z0-9]*(?:\s+[A-Z][A-Za-z0-9]*)+\b/g) || [];
    const singles = t.match(/\b[A-Z][a-z]{2,}\b/g) || [];
    return [...multi, ...singles].map((x) => x.toLowerCase());
  };
  const A = new Set(prop(a));
  const B = new Set(prop(b));
  let n = 0;
  for (const x of A) if (B.has(x)) n += 1;
  return n;
}

export function clusterDiscoveredItems(items: DiscoveredNewsItem[]): {
  clusters: V2Cluster[];
  countryRejected: number;
  opinionRejected: number;
  stats: { input: number; clusters: number };
} {
  const now = new Date().toISOString();
  const groups: { seed: DiscoveredNewsItem; members: DiscoveredNewsItem[] }[] = [];

  for (const item of items) {
    const url = canonicalizeUrl(item.url);
    let placed = false;
    for (const g of groups) {
      // Compare against every member, not just the seed. An item can be plainly
      // the same event as a later member while sharing little wording with the
      // seed headline, and seed-only matching split those into rival clusters
      // that each reached WRITE_ELIGIBLE as if they were separate stories.
      const relatedTo = (other: DiscoveredNewsItem) => {
        const titleDup = isNearDuplicateTitle(other.title, item.title);
        const jac = jaccardTokens(titleTokens(other.title), titleTokens(item.title));
        const proper = sharedProperNouns(other.title, item.title);
        const closeTime =
          item.publishedAt && other.publishedAt
            ? Math.abs(Date.parse(item.publishedAt) - Date.parse(other.publishedAt)) <
              36 * 3600_000
            : true;
        const related =
          titleDup ||
          jac >= 0.38 ||
          (proper >= 1 && jac >= 0.22) ||
          (proper >= 2 && closeTime) ||
          (proper >= 1 && jac >= 0.18 && closeTime);
        return closeTime && related;
      };
      const sameUrl = g.members.some((m) => canonicalizeUrl(m.url) === url);
      if (sameUrl || g.members.some(relatedTo)) {
        g.members.push(item);
        placed = true;
        break;
      }
    }
    if (!placed) groups.push({ seed: item, members: [item] });
  }

  // First-fit is order dependent: two groups can end up holding one event when
  // the linking item arrives last. Fold them together before anything downstream
  // treats them as separate stories.
  for (let merged = true; merged; ) {
    merged = false;
    outer: for (let i = 0; i < groups.length; i += 1) {
      for (let j = i + 1; j < groups.length; j += 1) {
        const link = groups[i].members.some((a) =>
          groups[j].members.some(
            (b) =>
              isNearDuplicateTitle(a.title, b.title) ||
              (sharedProperNouns(a.title, b.title) >= 2 &&
                jaccardTokens(titleTokens(a.title), titleTokens(b.title)) >= 0.3),
          ),
        );
        if (!link) continue;
        groups[i].members.push(...groups[j].members);
        groups.splice(j, 1);
        merged = true;
        break outer;
      }
    }
  }

  let countryRejected = 0;
  let opinionRejected = 0;
  const clusters: V2Cluster[] = [];

  for (const g of groups) {
    const opinion = assessOpinionSource({
      title: g.seed.title,
      description: g.members.map((m) => m.description || "").join(" "),
      url: g.seed.url,
    });
    if (opinion.isOpinion && !opinion.mayHaveUnderlyingEvent) {
      opinionRejected += 1;
      clusters.push({
        clusterId: clusterIdFromTitle(g.seed.title),
        title: g.seed.title,
        normalizedTitle: normalizeHeadline(g.seed.title),
        entities: entityHints(g.seed.title),
        primaryCountry: "OTHER",
        secondaryCountries: [],
        international: false,
        sources: [],
        importance: 0,
        bestTier: "LOW",
        status: "REJECTED",
        rejectReason: "opinion",
        rejectDetail: `REJECT_OPINION_SOURCE:${opinion.signals.slice(0, 3).join(",")}`,
        createdAt: now,
        updatedAt: now,
      });
      continue;
    }

    const sources: V2SourceRef[] = [];
    const seenKey = new Set<string>();
    for (const m of g.members) {
      const tier = classifySourceTier(m.url, m.sourceName || "");
      let host = "";
      try {
        host = new URL(m.url).hostname;
      } catch {
        host = m.url;
      }
      // Google News wrappers share one host — dedupe by publisher name instead.
      const key = /news\.google\.|news\.yahoo\./i.test(host)
        ? `named:${(m.sourceName || m.title || host).toLowerCase().slice(0, 48)}`
        : host;
      if (seenKey.has(key)) continue;
      seenKey.add(key);
      sources.push({
        url: m.url,
        name: m.sourceName || host,
        tier,
        publishedAt: m.publishedAt,
        title: m.title,
        description: m.description || (m.extra_snippets || []).join(" ").slice(0, 800) || undefined,
      });
    }

    const textBlob = g.members
      .map((m) => `${m.title}\n${m.description || ""}\n${(m.extra_snippets || []).join("\n")}`)
      .join("\n");
    const geo = classifyStoryCountry({
      title: g.seed.title,
      description: textBlob,
      // Do NOT pass sourceCountryHint as primary — event text only; hint used weakly inside classifier if needed
      sourceUrl: g.seed.url,
      sourceCountryHint: undefined,
    });
    // Allow weak hint only when event text has no geography at all
    const geoFinal =
      geo.reason === "no_clear_event_geo" || geo.reason === "weak_evidence_only"
        ? classifyStoryCountry({
            title: g.seed.title,
            description: textBlob,
            sourceUrl: g.seed.url,
            sourceCountryHint: g.seed.country,
          })
        : geo;
    if (!passesCountryFilter(geoFinal)) {
      countryRejected += 1;
      const primaryReject =
        geoFinal.primary === "SG" || geoFinal.primary === "OTHER"
          ? "OTHER"
          : geoFinal.primary === "INTL"
            ? "INTL"
            : geoFinal.primary;
      clusters.push({
        clusterId: clusterIdFromTitle(g.seed.title),
        title: g.seed.title,
        normalizedTitle: normalizeHeadline(g.seed.title),
        entities: entityHints(g.seed.title),
        primaryCountry: primaryReject,
        secondaryCountries: geoFinal.secondary,
        international: geoFinal.international,
        countryConfidence: geoFinal.confidence,
        countryReason: geoFinal.reason,
        categoryHint: g.seed.categoryHint,
        sources,
        importance: 0,
        bestTier: bestTier(sources.map((s) => s.tier)),
        status: "REJECTED",
        rejectReason: "country",
        rejectDetail: `geo=${geoFinal.primary} conf=${geoFinal.confidence} reason=${geoFinal.reason}`,
        createdAt: now,
        updatedAt: now,
      });
      continue;
    }
    // Low confidence is allowed into research; validation must HOLD_COUNTRY_UNCERTAIN
    // unless body evidence raises confidence.

    const best = bestTier(sources.map((s) => s.tier));
    const indie = countIndependentSources(sources);
    const independentReputable = indie.independentSourceCount;

    const importance = scoreImportance({
      title: g.seed.title,
      description: textBlob.slice(0, 1500),
      sourceCount: sources.length,
      bestTier: best,
      independentReputable,
    });
    const verifiability = assessVerifiability({
      clusterId: "pre_score",
      title: g.seed.title,
      normalizedTitle: normalizeHeadline(g.seed.title),
      entities: entityHints(g.seed.title),
      primaryCountry: "OTHER",
      secondaryCountries: [],
      international: false,
      sources,
      importance,
      bestTier: best,
      status: "CLUSTERED",
      createdAt: now,
      updatedAt: now,
    });

    let status: V2Cluster["status"] = "CLUSTERED";
    let rejectReason: V2Cluster["rejectReason"];
    let rejectDetail: string | undefined;

    if (opinion.isOpinion && opinion.mayHaveUnderlyingEvent) {
      rejectDetail = `RESEARCH_UNDERLYING_EVENT:${opinion.signals.slice(0, 2).join(",")}`;
    }

    if (!sourcePassesGate(best, independentReputable)) {
      status = "REJECTED";
      rejectReason = "source";
      rejectDetail = `best=${best} independent=${independentReputable}`;
    } else if (!passesImportance(importance)) {
      status = "REJECTED";
      rejectReason = "importance";
      rejectDetail = `importance=${importance}`;
    }

    const primary =
      geoFinal.primary === "OTHER" || geoFinal.primary === "SG"
        ? "OTHER"
        : geoFinal.primary === "INTL"
          ? "INTL"
          : geoFinal.primary;

    clusters.push({
      clusterId: clusterIdFromTitle(
        sources.map((s) => s.title || "").sort((a, b) => b.length - a.length)[0] || g.seed.title,
      ),
      title: g.seed.title,
      normalizedTitle: normalizeHeadline(g.seed.title),
      entities: entityHints(g.seed.title),
      primaryCountry: primary,
      secondaryCountries: geoFinal.secondary,
      international: geoFinal.international,
      countryConfidence: geoFinal.confidence,
      countryReason: geoFinal.reason,
      categoryHint: g.seed.categoryHint,
      sources,
      importance,
      verifiabilityScore: verifiability.score,
      verifiabilityReasons: verifiability.reasons,
      bestTier: best,
      status,
      rejectReason,
      rejectDetail,
      createdAt: now,
      updatedAt: now,
    });
  }

  return {
    clusters,
    countryRejected,
    opinionRejected,
    stats: { input: items.length, clusters: clusters.length },
  };
}
