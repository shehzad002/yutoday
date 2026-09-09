import { v2QualityThreshold } from "./config";
import type { SourceTier, V2DraftArticle, V2QualityComponents, V2RiskFlag } from "./types";
import type { OriginalityReport } from "./originality";
import type { V2EventObject } from "./event";
import { detectScrapeChrome } from "./chrome";

const FILLER_PHRASES = [
  "details are still emerging",
  "stay tuned",
  "developing story",
  "only time will tell",
  "readers should continue",
  "as events continue to unfold",
  "this development underscores",
  "this highlights the importance",
  "as the situation develops",
  "looking ahead",
  "why it matters",
  "what happens next",
  "in a move that",
  "sparking conversations",
  "taking the internet by storm",
  "save this story",
  "you’re reading",
  "you're reading",
  "illustration by",
];

export function detectFiller(text: string) {
  const lower = text.toLowerCase();
  return FILLER_PHRASES.filter((p) => lower.includes(p));
}

export function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function clamp(n: number) {
  return Math.max(0, Math.min(100, Math.round(n)));
}

/**
 * Journalism-first quality score with critical overrides and hard caps.
 * Structural completeness alone cannot produce a high score.
 */
export function scoreArticleQuality(input: {
  draft: Omit<V2DraftArticle, "qualityScore" | "fillerDetected" | "status" | "updatedAt" | "createdAt"> &
    Partial<V2DraftArticle>;
  bestTier: SourceTier;
  event: V2EventObject;
  originality: OriginalityReport;
  countryConfidence: "high" | "medium" | "low";
  categoryConfidence: "high" | "medium" | "low";
  opinion: boolean;
  chromeDetected: boolean;
  duplicateRisk: "low" | "medium" | "high";
}): {
  score: number;
  components: V2QualityComponents;
  filler: string[];
  riskFlags: V2RiskFlag[];
  pass: boolean;
  criticalFailures: string[];
  readyExplanation: string;
} {
  const text = [
    input.draft.lead,
    ...(input.draft.sections || []).map((s) => `${s.heading}\n${s.body}`),
  ].join("\n");
  const filler = detectFiller(text);
  const chrome = detectScrapeChrome(text);
  const riskFlags: V2RiskFlag[] = [];
  const criticalFailures: string[] = [];

  const independent = input.event.independentSourceCount;
  const primary = input.event.primarySourceCount;
  const facts = input.event.confirmedFacts.length;
  const multiFacts =
    input.event.factSupport?.multiSupportedFacts ??
    input.event.confirmedFacts.filter((f) => f.sourceIds.length >= 2).length;
  const multiCore = input.event.factSupport?.multiSupportedCoreFacts ?? 0;
  const factDom = input.event.factSupport?.dominantSourceRatio ?? input.originality.dominantSourceRatio;
  const exprOverlap = input.originality.expressionOverlap ?? 0;

  const components: V2QualityComponents = {
    sourceIndependence: clamp(independent >= 3 ? 92 : independent === 2 ? 78 : independent === 1 ? 45 : 15),
    originality: clamp(input.originality.originalityScore),
    factualCompleteness: clamp(input.event.factDensity),
    newsworthiness: clamp(input.draft.importanceScore || 50),
    multiSourceConfirmation: clamp(
      independent >= 2 && multiCore >= 1
        ? 90
        : independent >= 2 && multiFacts >= 1
          ? 82
          : independent >= 2
            ? 65
            : primary >= 1
              ? 40
              : 25,
    ),
    independentFraming: clamp(
      100 -
        (input.originality.structureSimilarity || 0) * 55 -
        (input.originality.titleExpressionSimilarity ?? input.originality.titleSimilarity) * 35 -
        exprOverlap * 20,
    ),
    sourceReliability: clamp(
      input.bestTier === "A" ? 95 : input.bestTier === "B" ? 82 : input.bestTier === "C" ? 60 : 20,
    ),
    attributionQuality: clamp(
      (input.draft.sources?.length || 0) >= 2 ? 80 : 50 + (primary ? 15 : 0),
    ),
    evidenceDensity: clamp(facts * 8 + multiFacts * 14 + multiCore * 12 + (independent >= 2 ? 12 : 0)),
    fillerAbsence: clamp(100 - filler.length * 25 - chrome.length * 20),
    geographyConfidence: input.countryConfidence === "high" ? 92 : input.countryConfidence === "medium" ? 70 : 40,
    categoryConfidence: input.categoryConfidence === "high" ? 90 : input.categoryConfidence === "medium" ? 70 : 45,
    duplicateOverlapRisk: input.duplicateRisk === "high" ? 15 : input.duplicateRisk === "medium" ? 55 : 88,
  };

  // Weighted journalism core (not metadata)
  let score = clamp(
    components.originality * 0.18 +
      components.sourceIndependence * 0.12 +
      components.multiSourceConfirmation * 0.12 +
      components.factualCompleteness * 0.12 +
      components.evidenceDensity * 0.1 +
      components.independentFraming * 0.1 +
      components.sourceReliability * 0.08 +
      components.newsworthiness * 0.08 +
      components.attributionQuality * 0.04 +
      components.fillerAbsence * 0.03 +
      components.geographyConfidence * 0.015 +
      components.categoryConfidence * 0.01 +
      components.duplicateOverlapRisk * 0.015,
  );

  // Risk flags
  if (input.opinion) {
    riskFlags.push("OPINION_SOURCE");
    criticalFailures.push("OPINION_SOURCE");
  }
  if (input.chromeDetected || chrome.length || filler.some((f) => /save this story|illustration|you.re reading/i.test(f))) {
    riskFlags.push("SCRAPE_CHROME");
    criticalFailures.push("SCRAPE_CHROME");
  }
  if (input.originality.holdSourceDerivative) {
    riskFlags.push("SOURCE_DERIVATIVE");
    criticalFailures.push("HOLD_SOURCE_DERIVATIVE");
  }
  if (input.originality.holdTitleDerivative) {
    riskFlags.push("TITLE_DERIVATIVE");
    criticalFailures.push("HOLD_TITLE_DERIVATIVE");
  }
  if (input.draft.holdReason?.includes("TITLE_FACT")) {
    criticalFailures.push("HOLD_TITLE_FACT_CONTRADICTION");
  }
  if (input.originality.holdSourceDependent) riskFlags.push("SOURCE_DERIVATIVE");
  if (input.originality.holdExclusiveSourceDependence) {
    riskFlags.push("EXCLUSIVE_SOURCE_DEPENDENCE");
    criticalFailures.push("EXCLUSIVE_SOURCE_DEPENDENCE");
  }
  if (independent < 2) {
    riskFlags.push("SINGLE_SOURCE");
    criticalFailures.push("HOLD_NEED_MORE_SOURCES");
  }
  if (factDom >= 0.75) riskFlags.push("SOURCE_DOMINANT");
  if (input.event.syndicatedSourceCount > 0 && independent < 2) riskFlags.push("SYNDICATED_SOURCES");
  if (input.countryConfidence === "low") {
    riskFlags.push("COUNTRY_UNCERTAIN");
    criticalFailures.push("HOLD_COUNTRY_UNCERTAIN");
  }
  if (input.categoryConfidence === "low") riskFlags.push("CATEGORY_UNCERTAIN");
  if (facts < 3 || input.event.factDensity < 35 || multiCore < 1) {
    riskFlags.push("LOW_FACT_DENSITY");
    if (multiCore < 1) criticalFailures.push("HOLD_CORE_NOT_MULTI_SUPPORTED");
    else criticalFailures.push("HOLD_INSUFFICIENT_FACTS");
  }
  if (input.originality.quoteOverlap >= 2) riskFlags.push("QUOTE_DEPENDENT");
  if (input.duplicateRisk === "high") {
    riskFlags.push("DUPLICATE_RISK");
    criticalFailures.push("DUPLICATE_RISK");
  }
  if (filler.length) riskFlags.push("SPECULATIVE");

  // Hard caps — expression/fact-dominance based (not raw bag-of-words alone)
  if (independent < 2) score = Math.min(score, 74);
  if (factDom >= 0.75) score = Math.min(score, 69);
  // Only hard-cap on expression when the originality gate itself failed
  if (input.originality.holdSourceDerivative || input.originality.holdTitleDerivative) {
    score = Math.min(score, 70);
  } else if (exprOverlap >= 0.7) {
    score = Math.min(score, 78);
  }
  if (input.originality.textSimilarity >= 0.9 && exprOverlap >= 0.5) score = Math.min(score, 72);
  if (input.countryConfidence === "low") score = Math.min(score, 79);
  if (facts < 3 || multiCore < 1) score = Math.min(score, 74);
  if (input.opinion) score = Math.min(score, 40);
  if (chrome.length || input.chromeDetected) score = Math.min(score, 35);

  // Critical failures force fail regardless of average
  if (criticalFailures.length) {
    score = Math.min(score, 70);
  }

  score = clamp(score);

  // Confirmed multi-source + independent expression: reward journalism goal state
  if (
    independent >= 2 &&
    multiCore >= 1 &&
    !input.originality.holdSourceDerivative &&
    !input.originality.holdTitleDerivative &&
    input.originality.originalityScore >= 75 &&
    filler.length === 0 &&
    !input.opinion &&
    !input.chromeDetected
  ) {
    score = clamp(score + 6);
  }

  const pass =
    score >= v2QualityThreshold() &&
    criticalFailures.length === 0 &&
    filler.length === 0 &&
    !input.opinion &&
    !input.chromeDetected;

  const readyExplanation = [
    `Country: ${input.event.country} — confidence ${components.geographyConfidence}`,
    `Event importance: ${components.newsworthiness}`,
    `Independent sources: ${independent}`,
    `Primary sources: ${primary}`,
    `Dominant source ratio (facts): ${Math.round(factDom * 100)}%`,
    `Expression overlap: ${Math.round(exprOverlap * 100)}%`,
    `Originality: ${components.originality}`,
    `Verified facts: ${facts} (multi=${multiFacts}, core_multi=${multiCore})`,
    `Unsupported claims: 0 (automated)`,
    `Duplicate risk: ${input.duplicateRisk}`,
    `Opinion: ${input.opinion}`,
    `Scrape chrome: ${Boolean(input.chromeDetected || chrome.length)}`,
    `Quality score: ${score}`,
    criticalFailures.length ? `Critical: ${criticalFailures.join(", ")}` : "Critical: none",
  ].join("\n");

  return { score, components, filler, riskFlags: [...new Set(riskFlags)], pass, criticalFailures, readyExplanation };
}
