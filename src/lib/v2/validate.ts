import { isNearDuplicateTitle } from "../dedupe";
import { isKeptNewsSlug } from "../keep-pages";
import type { Article } from "../types";
import { categorySanityCheck } from "./category";
import { detectScrapeChrome } from "./chrome";
import { classifyStoryCountry, passesCountryFilter } from "./country";
import { assessOpinionSource } from "./opinion";
import { assessOriginality, buildExpressionFingerprint } from "./originality";
import { scoreArticleQuality } from "./quality";
import { assessTitleFactConsistency } from "./title-fact";
import type { V2Cluster, V2DraftArticle } from "./types";

export type ValidationResult = {
  ok: boolean;
  draft: V2DraftArticle;
  failures: string[];
};

export function validateV2Draft(
  draft: V2DraftArticle,
  cluster: V2Cluster,
  existing: Pick<Article, "slug" | "title">[],
  sourceTexts: { url: string; title: string; text: string }[],
): ValidationResult {
  const failures: string[] = [];
  const text = `${draft.lead}\n${draft.sections.map((s) => s.body).join("\n")}`;

  if (!draft.title?.trim()) failures.push("missing_title");
  if (!draft.lead?.trim()) failures.push("missing_lead");
  if (draft.sections.length < 2) failures.push("too_few_sections");
  if (draft.wordCount < 150) failures.push("too_short_hold");
  if (!draft.metaDescription || draft.metaDescription.length < 40) failures.push("weak_meta");
  if (isKeptNewsSlug(draft.proposedSlug)) failures.push("slug_is_keeper");

  const chrome = detectScrapeChrome(text);
  if (chrome.length) failures.push(`SCRAPE_CHROME:${chrome.slice(0, 3).join("|")}`);

  const opinion = assessOpinionSource({ title: draft.title, description: text });
  if (opinion.isOpinion) failures.push(`OPINION_SOURCE:${opinion.signals.slice(0, 2).join("|")}`);

  const geo = classifyStoryCountry({
    title: draft.title,
    description: text,
  });
  draft.secondaryCountries = geo.secondary;
  if (geo.evidence?.length) {
    (draft as V2DraftArticle & { countryEvidence?: unknown }).countryEvidence = geo.evidence;
  }

  const clusterTrusted =
    (cluster.countryConfidence === "high" || cluster.countryConfidence === "medium") &&
    (cluster.primaryCountry === "US" ||
      cluster.primaryCountry === "UK" ||
      cluster.primaryCountry === "CA" ||
      cluster.primaryCountry === "AU" ||
      cluster.primaryCountry === "INTL");

  if (
    (geo.primary === "US" || geo.primary === "UK" || geo.primary === "CA" || geo.primary === "AU" || geo.primary === "INTL") &&
    geo.confidence !== "low"
  ) {
    draft.primaryCountry = geo.primary === "INTL" ? "INTL" : geo.primary;
    draft.international = geo.international;
  } else if (clusterTrusted && (geo.confidence === "low" || geo.primary === "OTHER")) {
    // Weak body recheck: keep research/cluster desk assignment rather than failing closed on ambiguity
    draft.primaryCountry =
      cluster.primaryCountry === "OTHER" ? "US" : (cluster.primaryCountry as V2DraftArticle["primaryCountry"]);
    draft.international = Boolean(cluster.international || draft.primaryCountry === "INTL");
  } else {
    if (!passesCountryFilter(geo) && !draft.international) {
      failures.push(`geo_recheck_failed:${geo.primary}`);
    }
    if (geo.confidence === "low") failures.push("HOLD_COUNTRY_UNCERTAIN");
  }

  const cat = categorySanityCheck(draft.category, draft.title, text);
  if (!cat.ok) draft.category = cat.suggested;

  const countryConfidenceForQuality: "high" | "medium" | "low" =
    geo.confidence !== "low" && (geo.primary === "US" || geo.primary === "UK" || geo.primary === "CA" || geo.primary === "AU" || geo.primary === "INTL")
      ? geo.confidence
      : clusterTrusted
        ? cluster.countryConfidence || "medium"
        : geo.confidence;

  for (const article of existing) {
    if (isNearDuplicateTitle(draft.title, article.title)) {
      draft.duplicateRisk = "high";
      if (isKeptNewsSlug(article.slug)) failures.push(`keeper_duplicate:${article.slug}`);
      else failures.push(`existing_duplicate:${article.slug}`);
    }
  }

  const entities = draft.event?.entities || [];
  const fingerprints = sourceTexts.map((s) =>
    buildExpressionFingerprint({
      url: s.url,
      title: s.title,
      text: s.text,
      entities,
    }),
  );

  const quotes = text.match(/[“"]([^”"]{20,160})[”"]/g) || [];
  let exclusiveQuoteHits = 0;
  for (const q of quotes) {
    const inner = q.replace(/[“”"]/g, "");
    const hits = sourceTexts.filter((s) => s.text.includes(inner.slice(0, 40)));
    if (hits.length === 1) exclusiveQuoteHits += 1;
  }

  const originality = assessOriginality({
    draftTitle: draft.title,
    draftText: text,
    sourceTitles: sourceTexts.map((s) => s.title),
    sourceTexts: sourceTexts.map((s) => s.text),
    sourceUrls: sourceTexts.map((s) => s.url),
    entities,
    fingerprints,
    factDominantSourceRatio: draft.event?.factSupport?.dominantSourceRatio,
    quoteCountFromExclusiveSources: exclusiveQuoteHits,
    totalQuotes: quotes.length,
  });
  draft.originality = originality;
  draft.originalityScore = originality.originalityScore;
  draft.dominantSourceRatio =
    draft.event?.factSupport?.dominantSourceRatio ?? originality.dominantSourceRatio;
  draft.titleSimilarity = originality.titleSimilarity;
  draft.textSimilarity = originality.textSimilarity;
  draft.expressionOverlap = originality.expressionOverlap;
  draft.multiSupportedFactCount = draft.event?.factSupport?.multiSupportedFacts;

  if (originality.holdSourceDerivative) failures.push("HOLD_SOURCE_DERIVATIVE");
  if (originality.holdTitleDerivative) failures.push("HOLD_TITLE_DERIVATIVE");
  if (originality.holdSourceDependent) failures.push("HOLD_SOURCE_DEPENDENT");
  if (originality.holdExclusiveSourceDependence) failures.push("EXCLUSIVE_SOURCE_DEPENDENCE");

  if (draft.event?.factSupport && draft.event.factSupport.multiSupportedCoreFacts < 1) {
    failures.push("HOLD_CORE_NOT_MULTI_SUPPORTED");
  }

  if (draft.event) {
    const titleFact = assessTitleFactConsistency({
      title: draft.title,
      confirmedFacts: draft.event.confirmedFacts || [],
      atomicFacts: draft.event.atomicFacts,
    });
    if (!titleFact.ok && titleFact.reason) {
      failures.push(titleFact.reason);
    }
  }

  const event = draft.event!;
  const q = scoreArticleQuality({
    draft,
    bestTier: cluster.bestTier,
    event,
    originality,
    countryConfidence: countryConfidenceForQuality,
    categoryConfidence: cat.ok ? "high" : "medium",
    opinion: opinion.isOpinion,
    chromeDetected: chrome.length > 0,
    duplicateRisk: draft.duplicateRisk,
  });

  draft.qualityScore = q.score;
  draft.qualityComponents = q.components;
  draft.riskFlags = q.riskFlags;
  draft.readyExplanation = q.readyExplanation;
  draft.fillerDetected = q.filler.length > 0;
  if (draft.fillerDetected) failures.push(`filler:${q.filler.join("|")}`);
  if (!q.pass) failures.push(`quality_below_threshold:${q.score}`);
  for (const c of q.criticalFailures) {
    if (!failures.includes(c)) failures.push(c);
  }

  const hard = failures.filter((f) => !f.startsWith("category_corrected"));

  if (hard.length) {
    const holdish = hard.some(
      (f) =>
        f.startsWith("keeper_") ||
        f.startsWith("HOLD_") ||
        f.includes("SOURCE_DERIVATIVE") ||
        f.includes("EXCLUSIVE_SOURCE") ||
        f.includes("COUNTRY_UNCERTAIN"),
    );
    draft.status = holdish ? "HOLD" : "REJECTED";
    draft.holdReason = hard.join("; ");
    return { ok: false, draft, failures: hard };
  }

  draft.status = "READY";
  draft.updatedAt = new Date().toISOString();
  return { ok: true, draft, failures: [] };
}

export function suggestInternalLinks(
  draft: V2DraftArticle,
  pool: Pick<Article, "slug" | "title" | "category">[],
  limit = 3,
) {
  const scored = pool
    .filter((a) => a.slug !== draft.proposedSlug)
    .map((a) => {
      let score = 0;
      if (a.category === draft.category) score += 2;
      const dt = draft.title.toLowerCase().split(/\W+/);
      const at = a.title.toLowerCase().split(/\W+/);
      const shared = dt.filter((w) => w.length > 4 && at.includes(w)).length;
      score += shared;
      return { slug: a.slug, label: a.title, score };
    })
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return scored.map(({ slug, label }) => ({ slug, label }));
}
