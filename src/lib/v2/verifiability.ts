/**
 * Cheap, deterministic pre-research RANKER.
 * Hard-skips only clearly unsuitable clusters. Score never overrides downstream gates.
 */
import { titleTokens } from "../dedupe";
import { sourceFamily } from "./syndication";
import type { V2Cluster } from "./types";

export type VerifiabilityAssessment = {
  score: number;
  /** Rankable (not hard-disqualified). Not a high-score threshold. */
  qualified: boolean;
  rankable: boolean;
  hardDisqualifyReason?: string;
  reasons: string[];
  penalties: string[];
  sourceCandidateCount: number;
  independentFamilies: number;
  sameEventConfidence: number;
  hardOutcome: boolean;
};

const HARD_EVENT =
  /\b(announces?|confirmed?|approved|rejected|resigns?|elected|wins?|sentenced|charged|arrested|crash(?:es|ed)?|killed|dies?|cuts?|lays? off|launch(?:es|ed)?|issues?|warn(?:s|ed|ing)?|declares?|sanctions?|tariffs?|results?|floods?|hurricane|earthquake)\b/i;
const HARD_OPINION =
  /\b(opinion|editorial|op-ed|oped|column(?:ist)?|what\s+(?:this|it)\s+means|explainer|listicle|quiz|rumou?rs?|speculation)\b/i;
const HARD_JUNK =
  /\b(best\s+\w+\s+airline|live champions league table|customer satisfaction|how to watch|what to watch|odds|predictions?)\b/i;
const SOFT_FRAMING = /\b(analysis|profile|review|ranking|live(?:\s+blog)?|updates?|exclusive|preview|guide)\b/i;
const WRAPPER_FAMILIES = new Set(["google_news_unknown", "yahoo", "msn"]);

function overlap(a: string, b: string) {
  const A = new Set(titleTokens(a).filter((t) => t.length > 3));
  const B = new Set(titleTokens(b).filter((t) => t.length > 3));
  let shared = 0;
  for (const token of A) if (B.has(token)) shared += 1;
  return shared / (A.size + B.size - shared || 1);
}

function rankingFamily(url: string, name: string) {
  const fam = sourceFamily(url, name);
  if (WRAPPER_FAMILIES.has(fam)) return "";
  return fam;
}

function hardDisqualify(cluster: V2Cluster, families: Set<string>, avgOverlap: number, titles: string[]): string | undefined {
  const blob = `${cluster.title} ${cluster.sources.map((s) => `${s.title || ""} ${s.description || ""}`).join(" ")}`;
  const title = cluster.title.trim();
  if (!title || title.length < 12 || titleTokens(title).length < 3) return "empty_or_invalid_event_signature";
  if (HARD_OPINION.test(blob)) return "explicit_opinion_or_nonnews";
  if (HARD_JUNK.test(title)) return "listicle_or_junk";
  if (!cluster.sources.length) return "no_source_candidates";
  const realUrls = cluster.sources.filter((s) => /^https?:\/\//i.test(s.url) && !/news\.google\./i.test(s.url));
  const wrapperOnly = realUrls.length === 0 && cluster.sources.every((s) => /news\.google\.|news\.yahoo\.|msn\.com/i.test(s.url));
  if (wrapperOnly) return "inaccessible_wrapper_junk";
  if (cluster.sources.length >= 2 && families.size < 2) return "syndication_only_no_independent_candidate";
  if (titles.length >= 2 && avgOverlap < 0.06) return "unrelated_source_cluster";
  if (
    cluster.countryConfidence === "low" &&
    /geo_mismatch|impossible_geo|country_conflict/i.test(cluster.countryReason || "")
  ) {
    return "impossible_geography_mismatch";
  }
  return undefined;
}

export function assessVerifiability(cluster: V2Cluster): VerifiabilityAssessment {
  const reasons: string[] = [];
  const penalties: string[] = [];
  const sources = cluster.sources.slice(0, 8);
  const families = new Set(
    sources.map((s) => rankingFamily(s.url, s.name)).filter(Boolean),
  );
  const independentFamilies = families.size;
  const titles = sources.map((s) => s.title || "").filter(Boolean);
  const pairScores = titles.flatMap((title, index) => titles.slice(index + 1).map((other) => overlap(title, other)));
  const avgOverlap = pairScores.length ? pairScores.reduce((a, b) => a + b, 0) / pairScores.length : titles.length === 1 ? 0.5 : 0;
  const hardOutcome = HARD_EVENT.test(cluster.title);
  const skip = hardDisqualify(cluster, families, avgOverlap, titles);
  if (skip) {
    return {
      score: 0,
      qualified: false,
      rankable: false,
      hardDisqualifyReason: skip,
      reasons: [skip],
      penalties: [skip],
      sourceCandidateCount: sources.length,
      independentFamilies,
      sameEventConfidence: Number(avgOverlap.toFixed(3)),
      hardOutcome,
    };
  }

  let score = 40;
  if (independentFamilies >= 3) {
    score += 22;
    reasons.push("three_independent_families");
  } else if (independentFamilies === 2) {
    score += 12;
    reasons.push("two_independent_families");
    penalties.push("only_two_publisher_families");
  } else {
    score -= 10;
    penalties.push("single_family_or_one_candidate");
    reasons.push("one_family_rankable");
  }

  if (sources.some((s) => s.tier === "A")) {
    score += 16;
    reasons.push("official_or_primary_source");
  } else {
    penalties.push("no_official_source");
    if (sources.filter((s) => s.tier === "B").length >= 2) {
      score += 10;
      reasons.push("two_reputable_candidates");
    } else if (sources.some((s) => s.tier === "A" || s.tier === "B")) {
      score += 6;
      reasons.push("one_reputable_candidate");
    } else {
      score -= 8;
      penalties.push("no_reputable_candidate");
    }
  }

  if (avgOverlap >= 0.32) {
    score += 14;
    reasons.push("headline_event_agreement");
  } else if (avgOverlap >= 0.16) {
    score += 6;
    reasons.push("medium_factual_overlap");
    penalties.push("medium_factual_overlap");
  } else if (titles.length >= 2) {
    score -= 6;
    penalties.push("weak_headline_agreement");
  }

  if (hardOutcome) {
    score += 14;
    reasons.push("explicit_hard_event");
  } else {
    score -= 6;
    penalties.push("weaker_hard_outcome_signal");
  }

  if (SOFT_FRAMING.test(`${cluster.title} ${sources.map((s) => s.description || "").join(" ")}`)) {
    score -= 10;
    penalties.push("soft_or_complex_framing");
  }
  if (sources.length >= 3) {
    score += 6;
    reasons.push("third_source_fallback");
  } else if (sources.length < 2) {
    score -= 8;
    penalties.push("fewer_than_two_source_candidates");
  } else {
    penalties.push("only_two_source_candidates");
  }

  score = Math.max(1, Math.min(100, score));
  return {
    score,
    qualified: true,
    rankable: true,
    reasons,
    penalties,
    sourceCandidateCount: sources.length,
    independentFamilies,
    sameEventConfidence: Number(avgOverlap.toFixed(3)),
    hardOutcome,
  };
}
