/**
 * Expression-aware originality / source-derivation gates.
 * Distinguishes FACTUAL token overlap from EXPRESSION copy.
 */

import { normalizeHeadline, titleTokens } from "../dedupe";
import { expressionTokens, stripFactualTokens } from "./facts";

function tokenize(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function jaccard(a: string[], b: string[]) {
  const A = new Set(a);
  const B = new Set(b);
  let o = 0;
  for (const x of A) if (B.has(x)) o += 1;
  return o / (A.size + B.size - o || 1);
}

function ngrams(tokens: string[], n: number) {
  const out: string[] = [];
  for (let i = 0; i <= tokens.length - n; i++) out.push(tokens.slice(i, i + n).join(" "));
  return out;
}

function cosineSparse(a: string[], b: string[]) {
  const fa = new Map<string, number>();
  const fb = new Map<string, number>();
  for (const t of a) fa.set(t, (fa.get(t) || 0) + 1);
  for (const t of b) fb.set(t, (fb.get(t) || 0) + 1);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const [, v] of fa) na += v * v;
  for (const [, v] of fb) nb += v * v;
  for (const [k, v] of fa) {
    if (fb.has(k)) dot += v * (fb.get(k) || 0);
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

function longestCommonExprNgram(a: string, b: string, entities: string[]) {
  const newsBoiler = new Set(
    `according latest figures government officials said says after before during against between announced confirmed reported reports report people including without within through another several million billion percent weekend season victory defeat result results`.split(
      /\s+/,
    ),
  );
  const ta = expressionTokens(a, entities).filter((t) => !newsBoiler.has(t));
  const tb = expressionTokens(b, entities).filter((t) => !newsBoiler.has(t));
  let best = 0;
  for (const n of [4, 5, 6, 8]) {
    if (ta.length < n || tb.length < n) continue;
    const setB = new Set(ngrams(tb, n));
    for (const g of ngrams(ta, n)) {
      const parts = g.split(" ");
      // Require at least one distinctive token (length >= 6) so common news scaffolding does not trip
      if (!parts.some((p) => p.length >= 6)) continue;
      if (setB.has(g)) best = Math.max(best, n);
    }
  }
  return best;
}

function titleExpressionSimilarity(draftTitle: string, sourceTitle: string, entities: string[]) {
  const stripTitleFacts = (t: string) =>
    stripFactualTokens(t, entities)
      .replace(
        /\b(box[\s-]?office|weekend|weekends|tops?|topping|leads?|leading|wins?|won|opens?|opening|closes?|closing|rules?|ruling|sixth|fifth|fourth|third|second|first|row|consecutive|domestic|record|estimates?)\b/gi,
        " ",
      )
      .replace(/\b\d+(st|nd|rd|th)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();

  const d = expressionTokens(stripTitleFacts(draftTitle), []);
  const s = expressionTokens(stripTitleFacts(sourceTitle), []);
  if (d.length < 2 || s.length < 2) {
    return {
      jaccard: jaccard(titleTokens(draftTitle), titleTokens(sourceTitle)),
      expression: 0,
      exactNormalize: normalizeHeadline(draftTitle) === normalizeHeadline(sourceTitle),
    };
  }
  return {
    jaccard: jaccard(titleTokens(draftTitle), titleTokens(sourceTitle)),
    expression: Math.max(jaccard(d, s), cosineSparse(d, s)),
    exactNormalize: normalizeHeadline(draftTitle) === normalizeHeadline(sourceTitle),
  };
}

export type ExpressionFingerprint = {
  url: string;
  title: string;
  titleStructure: string[];
  distinctivePhrases: string[];
  paragraphProgression: string[];
  unusualDescriptors: string[];
};

const DESCRIPTOR =
  /\b(?:stunning|dramatic|bombshell|explosive|unprecedented|shocking|devastating|humiliating|bizarre|extraordinary|firestorm|backlash|slammed|blasted|torched)\b/gi;

export function buildExpressionFingerprint(input: {
  url: string;
  title: string;
  text: string;
  entities?: string[];
}): ExpressionFingerprint {
  const entities = input.entities || [];
  const paras = input.text.split(/\n+/).map((p) => p.trim()).filter((p) => p.length > 40);
  const exprTok = expressionTokens(input.text, entities);
  const phrases = new Set<string>();
  for (const n of [4, 5]) {
    for (const g of ngrams(exprTok, n).slice(0, 80)) phrases.add(g);
  }
  const descriptors = [...new Set((input.text.match(DESCRIPTOR) || []).map((x) => x.toLowerCase()))];
  const progression = paras.slice(0, 8).map((p) => expressionTokens(p, entities).slice(0, 6).join(" "));

  return {
    url: input.url,
    title: input.title,
    titleStructure: expressionTokens(input.title, entities),
    distinctivePhrases: [...phrases].slice(0, 60),
    paragraphProgression: progression,
    unusualDescriptors: descriptors,
  };
}

function fingerprintMatch(
  draftText: string,
  draftTitle: string,
  fp: ExpressionFingerprint,
  entities: string[],
) {
  const draftPhrases = new Set(ngrams(expressionTokens(draftText, entities), 4));
  let phraseHits = 0;
  for (const p of fp.distinctivePhrases) {
    if (draftPhrases.has(p)) phraseHits += 1;
  }
  const phraseRate = fp.distinctivePhrases.length
    ? phraseHits / Math.min(40, fp.distinctivePhrases.length)
    : 0;

  const draftProg = draftText
    .split(/[.!?]+/)
    .map((s) => expressionTokens(s, entities).slice(0, 6).join(" "))
    .filter(Boolean)
    .slice(0, 8);
  let progHits = 0;
  for (let i = 0; i < Math.min(draftProg.length, fp.paragraphProgression.length); i++) {
    if (
      fp.paragraphProgression[i] &&
      jaccard(draftProg[i].split(" "), fp.paragraphProgression[i].split(" ")) >= 0.5
    ) {
      progHits += 1;
    }
  }
  const progressionRate =
    Math.min(draftProg.length, fp.paragraphProgression.length) > 0
      ? progHits / Math.min(draftProg.length, fp.paragraphProgression.length)
      : 0;

  const titleExpr = titleExpressionSimilarity(draftTitle, fp.title, entities).expression;
  const descHits = fp.unusualDescriptors.filter((d) =>
    draftText.toLowerCase().includes(d),
  ).length;

  return { phraseRate, progressionRate, titleExpr, descHits };
}

export type OriginalityReport = {
  dominantSourceUrl?: string;
  /** Fact-contribution dominance when provided; else expression trigram diagnostic. */
  dominantSourceRatio: number;
  titleSimilarity: number;
  titleExpressionSimilarity: number;
  /** Diagnostic bag-of-words (not a hard gate alone). */
  textSimilarity: number;
  factualTokenOverlap: number;
  expressionOverlap: number;
  structureSimilarity: number;
  quoteOverlap: number;
  exclusiveQuoteDependence: boolean;
  originalityScore: number;
  longestCommonNgram: number;
  longestExpressionNgram: number;
  fingerprintPhraseRate: number;
  holdSourceDerivative: boolean;
  holdTitleDerivative: boolean;
  holdSourceDependent: boolean;
  holdExclusiveSourceDependence: boolean;
  reasons: string[];
  diagnostics: Record<string, number | string | boolean>;
};

export function assessOriginality(input: {
  draftTitle: string;
  draftText: string;
  sourceTitles: string[];
  sourceTexts: string[];
  sourceUrls: string[];
  entities?: string[];
  fingerprints?: ExpressionFingerprint[];
  /** Fact-based dominance ratio from support graph (preferred). */
  factDominantSourceRatio?: number;
  quoteCountFromExclusiveSources?: number;
  totalQuotes?: number;
}): OriginalityReport {
  const entities = input.entities || [];
  const draftTok = tokenize(input.draftText);
  const draftExpr = expressionTokens(input.draftText, entities);
  const reasons: string[] = [];

  let bestText = 0;
  let bestFactual = 0;
  let bestExpr = 0;
  let bestTitle = 0;
  let bestTitleExpr = 0;
  let bestStruct = 0;
  let bestIdx = -1;
  let bestLcp = 0;
  let bestExprLcp = 0;
  let quoteOverlap = 0;
  let bestFpPhrase = 0;
  let bestFpProg = 0;

  // Strip quotes from draft for expression comparison (quotes are exact by nature)
  const draftSansQuotes = input.draftText.replace(/[“"]([^”"]{10,200})[”"]/g, " ");
  const draftQuotes = input.draftText.match(/[“"]([^”"]{20,160})[”"]/g) || [];

  for (let i = 0; i < input.sourceTexts.length; i++) {
    const src = input.sourceTexts[i] || "";
    const srcSansQuotes = src.replace(/[“"]([^”"]{10,200})[”"]/g, " ");
    const srcTok = tokenize(src);
    const srcExpr = expressionTokens(srcSansQuotes, entities);

    const textSim = Math.max(jaccard(draftTok, srcTok), cosineSparse(draftTok, srcTok));
    const exprSim = Math.max(jaccard(draftExpr, srcExpr), cosineSparse(draftExpr, srcExpr));
    // Diagnostic: bag-of-words excess beyond expression (shared names/dates inflate textSim)
    const factualSim = Math.max(0, textSim - exprSim * 0.85);

    const titleCmp = titleExpressionSimilarity(input.draftTitle, input.sourceTitles[i] || "", entities);

    const dSents = draftSansQuotes
      .split(/[.!?]+/)
      .map((s) => expressionTokens(s, entities))
      .filter((s) => s.length > 3)
      .slice(0, 8);
    const sSents = srcSansQuotes
      .split(/[.!?]+/)
      .map((s) => expressionTokens(s, entities))
      .filter((s) => s.length > 3)
      .slice(0, 8);
    let struct = 0;
    if (dSents.length && sSents.length) {
      let hits = 0;
      for (let j = 0; j < Math.min(dSents.length, sSents.length); j++) {
        if (jaccard(dSents[j], sSents[j]) >= 0.4) hits += 1;
      }
      struct = hits / Math.min(dSents.length, sSents.length);
    }

    // Exclude attributed quote spans from expression n-gram checks
    const lcp = longestCommonExprNgram(
      draftSansQuotes.slice(0, 4000),
      srcSansQuotes.slice(0, 8000),
      entities,
    );
    const exprLcp = lcp;

    for (const q of draftQuotes) {
      const inner = q.replace(/[“”"]/g, "");
      if (src.includes(inner.slice(0, 40))) quoteOverlap += 1;
    }

    const fp = input.fingerprints?.find((f) => f.url === input.sourceUrls[i]);
    let fpPhrase = 0;
    let fpProg = 0;
    if (fp) {
      const m = fingerprintMatch(draftSansQuotes, input.draftTitle, fp, entities);
      fpPhrase = m.phraseRate;
      fpProg = m.progressionRate;
    }

    const scoreKey = exprSim * 0.5 + exprLcp * 0.08 + struct * 0.25 + fpPhrase * 0.3;
    const prevKey =
      bestExpr * 0.5 + bestExprLcp * 0.08 + bestStruct * 0.25 + bestFpPhrase * 0.3;
    if (scoreKey >= prevKey || (bestIdx < 0 && textSim > bestText)) {
      bestText = textSim;
      bestFactual = factualSim;
      bestExpr = exprSim;
      bestTitle = titleCmp.jaccard;
      bestTitleExpr = titleCmp.expression;
      bestStruct = struct;
      bestLcp = lcp;
      bestExprLcp = exprLcp;
      bestIdx = i;
      bestFpPhrase = fpPhrase;
      bestFpProg = fpProg;
    }
  }

  // Trigram diagnostic (expression tokens)
  let exprTrigramRatio = 0;
  if (bestIdx >= 0) {
    const srcTri = new Set(ngrams(expressionTokens(input.sourceTexts[bestIdx] || "", entities), 3));
    const draftTri = ngrams(draftExpr, 3);
    const hit = draftTri.filter((t) => srcTri.has(t)).length;
    exprTrigramRatio = draftTri.length ? hit / draftTri.length : 0;
  }

  const factDom =
    typeof input.factDominantSourceRatio === "number"
      ? input.factDominantSourceRatio
      : exprTrigramRatio;

  const exclusiveQuoteDependence =
    (input.totalQuotes || draftQuotes.length) >= 2 &&
    (input.quoteCountFromExclusiveSources || 0) >= 2 &&
    (input.quoteCountFromExclusiveSources || 0) / Math.max(1, input.totalQuotes || draftQuotes.length) >= 0.67;

  let originalityScore = 100;
  // Soft scoring — expression-weighted; shared facts should not collapse the score
  originalityScore -= Math.round(bestExpr * 32);
  originalityScore -= Math.round(
    bestExprLcp >= 8 ? 22 : bestExprLcp >= 6 ? 6 : bestExprLcp >= 4 ? 3 : 0,
  );
  originalityScore -= Math.round(bestStruct * 18);
  originalityScore -= Math.round(bestTitleExpr * 18);
  originalityScore -= Math.round(bestFpPhrase * 28);
  originalityScore -= Math.round(bestFpProg * 12);
  if (exclusiveQuoteDependence) originalityScore -= 18;
  if (bestText >= 0.9 && bestExpr >= 0.45) originalityScore -= 15;
  originalityScore = Math.max(0, Math.min(100, originalityScore));

  // HARD GATES — expression / framing, NOT raw factual bag-of-words
  const draftSentCount = draftSansQuotes.split(/[.!?]+/).filter((s) => s.trim().length > 40).length;
  const srcSentCount =
    bestIdx >= 0
      ? (input.sourceTexts[bestIdx] || "").split(/[.!?]+/).filter((s) => s.trim().length > 40).length
      : 0;
  const structureCopy =
    bestExpr >= 0.45 &&
    bestStruct >= 0.7 &&
    draftSentCount >= 4 &&
    srcSentCount >= 4;

  const holdSourceDerivative =
    bestExprLcp >= 8 ||
    bestExpr >= 0.62 ||
    structureCopy ||
    bestFpPhrase >= 0.32 ||
    (bestFpPhrase >= 0.2 && bestFpProg >= 0.55) ||
    // Near-total article copy still caught even if entity-heavy
    (bestText >= 0.85 && bestExpr >= 0.4);

  const titleExact =
    bestIdx >= 0 &&
    normalizeHeadline(input.draftTitle) === normalizeHeadline(input.sourceTitles[bestIdx] || "");
  const holdTitleDerivative =
    titleExact ||
    bestTitleExpr >= 0.72 ||
    (bestTitleExpr >= 0.55 && bestTitle >= 0.8);

  const holdSourceDependent =
    holdSourceDerivative || (input.sourceTexts.length <= 1 && bestExpr >= 0.48);

  const holdExclusiveSourceDependence = exclusiveQuoteDependence;

  if (holdSourceDerivative) reasons.push("HOLD_SOURCE_DERIVATIVE");
  if (holdTitleDerivative) reasons.push("HOLD_TITLE_DERIVATIVE");
  if (holdSourceDependent) reasons.push("HOLD_SOURCE_DEPENDENT");
  if (holdExclusiveSourceDependence) reasons.push("EXCLUSIVE_SOURCE_DEPENDENCE");

  return {
    dominantSourceUrl: bestIdx >= 0 ? input.sourceUrls[bestIdx] : undefined,
    dominantSourceRatio: Number(factDom.toFixed(3)),
    titleSimilarity: Number(bestTitle.toFixed(3)),
    titleExpressionSimilarity: Number(bestTitleExpr.toFixed(3)),
    textSimilarity: Number(bestText.toFixed(3)),
    factualTokenOverlap: Number(bestFactual.toFixed(3)),
    expressionOverlap: Number(bestExpr.toFixed(3)),
    structureSimilarity: Number(bestStruct.toFixed(3)),
    quoteOverlap,
    exclusiveQuoteDependence,
    originalityScore,
    longestCommonNgram: bestLcp,
    longestExpressionNgram: bestExprLcp,
    fingerprintPhraseRate: Number(bestFpPhrase.toFixed(3)),
    holdSourceDerivative,
    holdTitleDerivative,
    holdSourceDependent,
    holdExclusiveSourceDependence,
    reasons,
    diagnostics: {
      exprTrigramRatio: Number(exprTrigramRatio.toFixed(3)),
      fingerprintProgression: Number(bestFpProg.toFixed(3)),
      bagOfWordsTextSim: Number(bestText.toFixed(3)),
      usedAsHardGate_bagOfWords: false,
    },
  };
}

/** Locate draft sentences containing distinctive ≥8-token expression overlaps (for rewrite). */
export function findExpressionLeakSentences(input: {
  draftText: string;
  sourceTexts: string[];
  entities?: string[];
}): { sentence: string; ngramLen: number }[] {
  const entities = input.entities || [];
  const draftSans = input.draftText.replace(/[“"]([^”"]{10,200})[”"]/g, " ");
  const sents = draftSans
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 40);
  const out: { sentence: string; ngramLen: number }[] = [];
  for (const sent of sents) {
    let best = 0;
    for (const src of input.sourceTexts) {
      const srcSans = src.replace(/[“"]([^”"]{10,200})[”"]/g, " ");
      best = Math.max(best, longestCommonExprNgram(sent, srcSans, entities));
    }
    if (best >= 8) out.push({ sentence: sent, ngramLen: best });
  }
  return out.slice(0, 6);
}
