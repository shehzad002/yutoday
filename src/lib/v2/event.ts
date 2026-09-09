/**
 * Event-first research object — writer input is atomic facts, not source prose.
 */

import {
  assessFactDominance,
  buildAtomicFacts,
  computeFactSupportStats,
  orderFactsEditorially,
  type AtomicFact,
  type FactDominanceAssessment,
  type FactSupportStats,
} from "./facts";
import type { SourceTier, V2Claim, V2SourceRef } from "./types";
import { countIndependentSources } from "./syndication";
import { buildIndependentArticlePlan } from "./article-plan";
import {
  buildSanitizedWriterInput,
  formatSanitizedWriterPrompt,
  sanitizeAtomicFactsForWriter,
} from "./writer-input";

export type VerifiedFact = {
  claim: string;
  sourceIds: string[];
  confidence: "high" | "medium" | "low";
  primarySource: boolean;
  subject?: string;
  predicate?: string;
  object?: string;
  role?: AtomicFact["role"];
};

export type SafeQuote = {
  quote: string;
  speaker?: string;
  sourceUrl: string;
  context?: string;
  primaryOrigin?: boolean;
};

export type V2EventObject = {
  eventId: string;
  eventTitle: string;
  entities: string[];
  location?: string;
  country: string;
  countryConfidence: "high" | "medium" | "low";
  countryReason: string;
  topic?: string;
  sourceUrls: string[];
  primarySources: V2SourceRef[];
  supportingSources: V2SourceRef[];
  confirmedFacts: VerifiedFact[];
  atomicFacts: AtomicFact[];
  conflictingFacts: VerifiedFact[];
  unknowns: string[];
  safeQuotes: SafeQuote[];
  independentSourceCount: number;
  primarySourceCount: number;
  syndicatedSourceCount: number;
  factDensity: number;
  factSupport?: FactSupportStats;
  factDominance?: FactDominanceAssessment;
};

function extractEntities(title: string) {
  const STOP =
    /^(The|A|An|And|For|With|As|She|He|They|Talks|Future|Direction|Of|My|I|Pray|While|How|From|To|At|After|Their|Return|Old|Seat|In|His|Pursuit|Family|Seeks|Death|Penalty|Reflects|Rough|Day)$/;
  const raw =
    title.match(/\b[A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*){0,5}\b/g) || [];
  const out: string[] = [];
  for (const span of raw) {
    const parts = span.split(/\s+/);
    const kept: string[] = [];
    for (const p of parts) {
      if (STOP.test(p)) {
        if (kept.length) break;
        continue;
      }
      kept.push(p);
      if (kept.length >= 4) break;
    }
    const s = kept.join(" ").trim();
    if (s.length > 2 && !/^(The|A|An)$/.test(s)) out.push(s);
    // Also keep trailing 2-token person/org name (Amy Acton, Bernie Ecclestone)
    if (kept.length >= 2) {
      const tail = kept.slice(-2).join(" ");
      if (tail.length > 3) out.push(tail);
    }
  }
  return [...new Set(out)].slice(0, 12);
}

function extractQuotes(text: string, sourceUrl: string, primary: boolean): SafeQuote[] {
  const out: SafeQuote[] = [];
  const re =
    /([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3})?\s*(?:said|says|stated|told|according to)[^.“"]*[“"]([^”"]{20,180})[”"]/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && out.length < 4) {
    out.push({
      quote: m[2],
      speaker: m[1]?.trim() || undefined,
      sourceUrl,
      context: "attributed_in_source",
      primaryOrigin: primary,
    });
  }
  return out;
}

function atomicToVerified(f: AtomicFact, primaryUrls: Set<string>): VerifiedFact {
  return {
    claim: f.claim,
    sourceIds: f.sourceIds,
    confidence: f.confidence >= 0.9 ? "high" : f.confidence >= 0.75 ? "medium" : "low",
    primarySource: f.sourceIds.some((u) => primaryUrls.has(u)),
    subject: f.subject,
    predicate: f.predicate,
    object: f.object,
    role: f.role,
  };
}

export function buildEventObject(input: {
  clusterId: string;
  title: string;
  country: string;
  countryConfidence: "high" | "medium" | "low";
  countryReason: string;
  topic?: string;
  sourcesUsed: V2SourceRef[];
  cleanSnippetsBySource: { url: string; paras: string[]; passages?: import("../source-article").SourcePassage[]; tier: SourceTier }[];
  claims: V2Claim[];
}): V2EventObject {
  const primarySources = input.sourcesUsed.filter((s) => s.tier === "A");
  const supportingSources = input.sourcesUsed.filter((s) => s.tier !== "A");
  const counts = countIndependentSources(input.sourcesUsed);
  const primaryUrls = new Set(primarySources.map((s) => s.url));
  const entities = extractEntities(input.title);

  const atomic = orderFactsEditorially(
    buildAtomicFacts({
      cleanBySource: input.cleanSnippetsBySource,
      eventEntities: entities,
      eventTitle: input.title,
      eventId: input.clusterId,
    }),
  );

  const factSupport = computeFactSupportStats(atomic, primaryUrls);
  const factDominance = assessFactDominance(atomic, primaryUrls, counts.independentSourceCount, {
    eventTitle: input.title,
    eventEntities: entities,
    cleanBySource: input.cleanSnippetsBySource,
  });
  if (factDominance.stats) {
    Object.assign(factSupport, factDominance.stats);
  }

  const confirmedFacts = atomic.slice(0, 20).map((f) => atomicToVerified(f, primaryUrls));

  const safeQuotes: SafeQuote[] = [];
  for (const block of input.cleanSnippetsBySource) {
    if (block.tier === "A" || block.tier === "B") {
      safeQuotes.push(
        ...extractQuotes(block.paras.join(" "), block.url, primaryUrls.has(block.url) || block.tier === "A"),
      );
    }
  }

  const multi = factSupport.multiSupportedFacts;
  const multiCore = factSupport.multiSupportedCoreFacts;
  const factDensity = Math.min(
    100,
    atomic.length * 8 +
      multi * 14 +
      multiCore * 12 +
      (counts.independentSourceCount >= 2 ? 18 : 0) +
      (primarySources.length ? 8 : 0),
  );

  const unknowns: string[] = [];
  if (!/\b(20\d{2}|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|yesterday)\b/i.test(input.title)) {
    unknowns.push("precise_timing_may_be_unclear");
  }
  if (counts.independentSourceCount < 2) unknowns.push("limited_independent_confirmation");
  if (factSupport.multiSupportedCoreFacts < 1) unknowns.push("core_event_weakly_confirmed");

  return {
    eventId: input.clusterId,
    eventTitle: input.title,
    entities,
    country: input.country,
    countryConfidence: input.countryConfidence,
    countryReason: input.countryReason,
    topic: input.topic,
    sourceUrls: input.sourcesUsed.map((s) => s.url),
    primarySources,
    supportingSources,
    confirmedFacts,
    atomicFacts: atomic.slice(0, 20),
    conflictingFacts: [],
    unknowns,
    safeQuotes: safeQuotes.slice(0, 3),
    independentSourceCount: counts.independentSourceCount,
    primarySourceCount: counts.primarySourceCount,
    syndicatedSourceCount: counts.syndicatedSourceCount,
    factDensity,
    factSupport,
    factDominance,
  };
}

/** Writer-facing prompt — sanitized semantic facts only; no source paragraphs or headlines. */
export function formatEventForWriter(event: V2EventObject) {
  const sanitizedFacts = sanitizeAtomicFactsForWriter(event.atomicFacts);
  const plan = buildIndependentArticlePlan(sanitizedFacts, []);
  const input = buildSanitizedWriterInput({
    event: { ...event, atomicFacts: sanitizedFacts },
    plan,
    verifiedOutcomes: [],
  });
  return formatSanitizedWriterPrompt(input);
}
