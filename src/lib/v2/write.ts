import { V2_REGION_BY_COUNTRY } from "./config";
import type { V2TargetCountry } from "./config";
import { classifyCategory } from "./category";
import { buildIndependentArticlePlan } from "./article-plan";
import { buildEventObject } from "./event";
import {
  assessOriginality,
  buildExpressionFingerprint,
  findExpressionLeakSentences,
} from "./originality";
import { v2CompleteJson } from "./mistral";
import { wordCount } from "./quality";
import { proposedSlug } from "./store";
import { assessTitleFactConsistency, verifiedOutcomesForWriter } from "./title-fact";
import {
  buildSanitizedWriterInput,
  detectSourceProseLeak,
  formatSanitizedWriterPrompt,
  sanitizeAtomicFactsForWriter,
} from "./writer-input";
import type { ResearchPacket } from "./research";
import type { V2Cluster, V2DraftArticle } from "./types";

const SYSTEM = `You are a YuToday staff editor writing an original news briefing from SEMANTIC FACTS and an INDEPENDENT ARTICLE PLAN.
Rules:
- Synthesize ONLY the listed semantic facts. Do not invent quotes, statistics, names, dates, motives, or expert opinions.
- Never mention AI, language models, or automation.
- Facts are INFORMATION tuples (subject | predicate | object + qualifiers). Reconstruct original prose; never echo claim wording as sentences.
- Follow the INDEPENDENT_ARTICLE_PLAN section order. Do NOT mirror any publisher's paragraph progression.
- Do NOT use template sections "Why It Matters", "What Happens Next", or "Key Takeaways".
- No filler ("details are still emerging", "stay tuned", "only time will tell").
- If something is unknown, say it is unknown.
- Length follows available facts — typically 220–450 words when the fact set supports it; do not pad with speculation.
- Prefer short factual headlines naming the event, entity, and place when useful.
- TITLE must derive ONLY from VERIFIED_OUTCOMES and CORE atomic facts. Never invent wins/loses/dies/approves/rejects/launches/cuts unless that exact state appears in VERIFIED_OUTCOMES.
- Use your own sentence construction. Do not reproduce distinctive wording. Do not synonym-spin.
- Prefer simple factual language where facts do not require elaborate expression.
- QUOTES: only inside quotation marks with attribution; do not build the article around quotes; never paste quote text as unattributed narrative.
Return JSON:
{
  "title": string,
  "seoTitle": string,
  "metaDescription": string,
  "excerpt": string,
  "lead": string,
  "sections": [{"heading": string, "body": string}],
  "tags": string[],
  "keywords": string[],
  "imageAlt": string
}`;

const REWRITE_SYSTEM = `You rewrite ONLY the flagged passages of a YuToday draft using SEMANTIC FACTS.
Rules:
- Replace each flagged passage with independent factual prose built from the facts.
- Do not invent facts.
- Do not copy or lightly rephrase any distinctive multi-word source expression.
- Do not show or echo the flagged source-like wording — write fresh sentences from facts only.
- Keep the rest of the article structure; return full updated lead + sections.
Return JSON: { "lead": string, "sections": [{"heading": string, "body": string}] }`;

const QUALITY_IMPROVE_SYSTEM = `You improve a near-complete YuToday draft by weaving in UNUSED verified semantic facts where they fit naturally.
Rules:
- Do not invent facts or pad with filler.
- Do not lower originality — keep independent wording.
- Only add facts that strengthen framing/completeness.
Return JSON: { "lead": string, "sections": [{"heading": string, "body": string}], "title"?: string }`;

type ParsedDraft = {
  title: string;
  seoTitle: string;
  metaDescription: string;
  excerpt: string;
  lead: string;
  sections: { heading: string; body: string }[];
  tags: string[];
  keywords: string[];
  imageAlt: string;
};

function parseGeneration(json: Record<string, unknown>): ParsedDraft | null {
  const sections = Array.isArray(json.sections)
    ? (json.sections as { heading?: string; body?: string }[])
        .filter((s) => s.heading && s.body)
        .map((s) => ({ heading: String(s.heading), body: String(s.body) }))
    : [];
  if (!json.title || !json.lead || sections.length < 2) return null;
  return {
    title: String(json.title),
    seoTitle: String(json.seoTitle || json.title).slice(0, 70),
    metaDescription: String(json.metaDescription || json.excerpt || "").slice(0, 160),
    excerpt: String(json.excerpt || "").slice(0, 280),
    lead: String(json.lead),
    sections,
    tags: Array.isArray(json.tags) ? json.tags.map(String).slice(0, 8) : [],
    keywords: Array.isArray(json.keywords) ? json.keywords.map(String).slice(0, 12) : [],
    imageAlt: String(json.imageAlt || json.title),
  };
}

function bodyOf(p: Pick<ParsedDraft, "lead" | "sections">) {
  return `${p.lead}\n${p.sections.map((s) => s.body).join("\n")}`;
}

function isUnavoidablePhrase(phrase: string, entities: string[]): boolean {
  const lower = phrase.toLowerCase();
  // Official names / legal terms / entity-heavy spans are not "expression leakage"
  const entityHits = entities.filter((e) => e.length >= 4 && lower.includes(e.toLowerCase())).length;
  if (entityHits >= 2) return true;
  if (
    /\b(grievous bodily harm|prime minister|united nations|national hurricane center|two-state solution)\b/i.test(
      phrase,
    )
  ) {
    return true;
  }
  return false;
}

async function rewriteExpressionLeaks(input: {
  parsed: ParsedDraft;
  event: ReturnType<typeof buildEventObject>;
  sourceTexts: string[];
  maxAttempts: number;
}): Promise<{ parsed: ParsedDraft; attempts: number; stillDerivative: boolean }> {
  let parsed = input.parsed;
  let attempts = 0;
  const entities = input.event.entities || [];
  const semanticLines = sanitizeAtomicFactsForWriter(input.event.atomicFacts)
    .map((f) => `${f.subject} | ${f.predicate} | ${f.object}`)
    .join("\n");

  while (attempts < input.maxAttempts) {
    const text = bodyOf(parsed);
    const o = assessOriginality({
      draftTitle: parsed.title,
      draftText: text,
      sourceTitles: [],
      sourceTexts: input.sourceTexts,
      sourceUrls: input.sourceTexts.map((_, i) => `src_${i}`),
      entities,
    });
    if (!o.holdSourceDerivative) {
      return { parsed, attempts, stillDerivative: false };
    }

    const leaks = findExpressionLeakSentences({
      draftText: text,
      sourceTexts: input.sourceTexts,
      entities,
    }).filter((l) => !isUnavoidablePhrase(l.sentence, entities));

    if (!leaks.length) {
      // Derivative for other reasons (structure/expr rate) — one bounded full rewrite from facts
      attempts += 1;
      const result = await v2CompleteJson(
        `Rewrite this draft from SEMANTIC FACTS only. Do not copy source expression or paragraph order.\n\nFACTS:\n${semanticLines}\n\nCURRENT_TITLE: ${parsed.title}\nCURRENT_LEAD: ${parsed.lead}\nCURRENT_SECTIONS:\n${parsed.sections.map((s) => `${s.heading}\n${s.body}`).join("\n\n")}`,
        REWRITE_SYSTEM,
        0.35,
      );
      if (!result) break;
      const next = result.json as Record<string, unknown>;
      const sections = Array.isArray(next.sections)
        ? (next.sections as { heading?: string; body?: string }[])
            .filter((s) => s.heading && s.body)
            .map((s) => ({ heading: String(s.heading), body: String(s.body) }))
        : [];
      if (!next.lead || sections.length < 2) break;
      parsed = { ...parsed, lead: String(next.lead), sections };
      continue;
    }

    attempts += 1;
    // Do NOT show the source phrase — only mark passage indices / current draft text to replace from facts
    const flagged = leaks.map((l, i) => `PASSAGE_${i + 1}:\n${l.sentence}`).join("\n\n");
    const result = await v2CompleteJson(
      `Replace the flagged passages with new prose from SEMANTIC FACTS only.\nDo not reuse multi-word distinctive wording from those passages.\n\nSEMANTIC_FACTS:\n${semanticLines}\n\nFLAGGED_PASSAGES_TO_REPLACE:\n${flagged}\n\nFULL_DRAFT_LEAD:\n${parsed.lead}\n\nFULL_SECTIONS:\n${parsed.sections.map((s) => `${s.heading}\n${s.body}`).join("\n\n")}`,
      REWRITE_SYSTEM,
      0.35,
    );
    if (!result) break;
    const next = result.json as Record<string, unknown>;
    const sections = Array.isArray(next.sections)
      ? (next.sections as { heading?: string; body?: string }[])
          .filter((s) => s.heading && s.body)
          .map((s) => ({ heading: String(s.heading), body: String(s.body) }))
      : [];
    if (!next.lead || sections.length < 2) break;
    parsed = { ...parsed, lead: String(next.lead), sections };
  }

  const finalText = bodyOf(parsed);
  const finalO = assessOriginality({
    draftTitle: parsed.title,
    draftText: finalText,
    sourceTitles: [],
    sourceTexts: input.sourceTexts,
    sourceUrls: input.sourceTexts.map((_, i) => `src_${i}`),
    entities,
  });
  return { parsed, attempts, stillDerivative: finalO.holdSourceDerivative };
}

/** Optional one-shot improve when quality is 82–83 from weak framing — unused facts only. */
export async function improveQualityNearMiss(input: {
  draft: V2DraftArticle;
  unusedFactLines: string[];
}): Promise<V2DraftArticle | null> {
  if (input.unusedFactLines.length < 1) return null;
  if (input.draft.qualityScore < 82 || input.draft.qualityScore > 83) return null;

  const result = await v2CompleteJson(
    `Improve framing/completeness using these UNUSED verified facts if they fit naturally. Do not pad.\n\nUNUSED_FACTS:\n${input.unusedFactLines.join("\n")}\n\nTITLE: ${input.draft.title}\nLEAD:\n${input.draft.lead}\nSECTIONS:\n${input.draft.sections.map((s) => `${s.heading}\n${s.body}`).join("\n\n")}`,
    QUALITY_IMPROVE_SYSTEM,
    0.25,
  );
  if (!result) return null;
  const next = result.json as Record<string, unknown>;
  const sections = Array.isArray(next.sections)
    ? (next.sections as { heading?: string; body?: string }[])
        .filter((s) => s.heading && s.body)
        .map((s) => ({ heading: String(s.heading), body: String(s.body) }))
    : [];
  if (!next.lead || sections.length < 2) return null;

  const title = next.title ? String(next.title) : input.draft.title;
  const fullText = `${next.lead}\n${sections.map((s) => `${s.heading} ${s.body}`).join("\n")}`;
  return {
    ...input.draft,
    title,
    lead: String(next.lead),
    sections,
    wordCount: wordCount(fullText),
    updatedAt: new Date().toISOString(),
  };
}

export async function writeV2Draft(
  cluster: V2Cluster,
  research: ResearchPacket,
): Promise<{
  draft: V2DraftArticle | null;
  event: ReturnType<typeof buildEventObject> | null;
  failure?: string;
  writerMeta?: Record<string, unknown>;
}> {
  const event = buildEventObject({
    clusterId: cluster.clusterId,
    title: cluster.title,
    country: String(cluster.primaryCountry),
    countryConfidence: cluster.countryConfidence || "medium",
    countryReason: cluster.countryReason || "cluster",
    topic: cluster.categoryHint,
    sourcesUsed: research.sourcesUsed,
    cleanSnippetsBySource: research.cleanBySource,
    claims: research.claims,
  });

  // Sanitize facts before any writer exposure (strip provenance supportingText)
  event.atomicFacts = sanitizeAtomicFactsForWriter(
    event.atomicFacts.map((f) => {
      const { provenance, ...rest } = f;
      return rest;
    }),
  );
  event.confirmedFacts = event.confirmedFacts.map((c) => {
    const match = event.atomicFacts.find((f) => f.claim === c.claim || f.subject === c.subject);
    return match
      ? {
          ...c,
          claim: match.claim,
          subject: match.subject,
          object: match.object,
          predicate: match.predicate,
        }
      : c;
  });

  if (event.independentSourceCount < 2) {
    return { draft: null, event, failure: "HOLD_NEED_MORE_SOURCES" };
  }

  const multiCore = event.factSupport?.multiSupportedCoreFacts ?? 0;
  if (multiCore < 1) {
    return {
      draft: null,
      event,
      failure: `RESEARCH_MORE:multiSupportedCoreFacts=${multiCore}`,
    };
  }

  const dominance = event.factDominance;
  if (dominance && !dominance.ok) {
    return {
      draft: null,
      event,
      failure:
        dominance.action === "RESEARCH_MORE"
          ? `RESEARCH_MORE:${dominance.reason}`
          : dominance.action === "HOLD_FACT_GRAPH"
            ? `HOLD_FACT_GRAPH:${dominance.reason}`
            : dominance.action === "HOLD_SOURCE_DOMINANT"
              ? `HOLD_SOURCE_DOMINANT:${dominance.reason}`
              : `HOLD_INSUFFICIENT_FACTS:${dominance.reason}`,
    };
  }

  if (event.factSupport && event.factSupport.factGraphValid === false) {
    return {
      draft: null,
      event,
      failure: `HOLD_FACT_GRAPH:factGraphValid=false`,
    };
  }

  // Extra dominance guard: nearly all substantive facts from one source
  const domRatio = event.factSupport?.dominantSourceRatio ?? 0;
  if (domRatio >= 0.75 && (event.factSupport?.multiSupportedFacts ?? 0) <= 2) {
    return {
      draft: null,
      event,
      failure: `RESEARCH_MORE:source_dominance=${domRatio}`,
    };
  }

  if (event.confirmedFacts.length < 3) {
    return { draft: null, event, failure: "HOLD_INSUFFICIENT_FACTS" };
  }

  const fingerprints = research.cleanBySource.map((b) =>
    buildExpressionFingerprint({
      url: b.url,
      title: b.title || cluster.title,
      text: b.paras.join("\n"),
      entities: event.entities,
    }),
  );
  const plan = buildIndependentArticlePlan(event.atomicFacts, fingerprints);
  const outcomes = verifiedOutcomesForWriter([...event.confirmedFacts, ...event.atomicFacts]);
  const sanitized = buildSanitizedWriterInput({ event, plan, verifiedOutcomes: outcomes });
  const prompt = formatSanitizedWriterPrompt(sanitized);

  const sourceParas = research.cleanBySource.flatMap((b) => b.paras);
  const leak = detectSourceProseLeak(prompt, sourceParas);
  if (leak.leaked) {
    return {
      draft: null,
      event,
      failure: `HOLD_SOURCE_PROSE_IN_PROMPT:${(leak.sample || "").slice(0, 80)}`,
      writerMeta: { sanitizedSchema: true, planReplanned: plan.replanned },
    };
  }

  const result = await v2CompleteJson(prompt, SYSTEM, 0.3);
  if (!result) {
    return { draft: null, event, failure: "ai_generation_failed" };
  }

  let parsed = parseGeneration(result.json as Record<string, unknown>);
  if (!parsed) {
    return { draft: null, event, failure: "ai_incomplete_json" };
  }

  const sourceTexts = research.cleanBySource.map((b) => b.paras.join("\n"));
  const rewritten = await rewriteExpressionLeaks({
    parsed,
    event,
    sourceTexts,
    maxAttempts: 2,
  });
  parsed = rewritten.parsed;
  // If still derivative after bounded rewrite, keep draft for validate → HOLD_SOURCE_DERIVATIVE

  const titleFact = assessTitleFactConsistency({
    title: parsed.title,
    confirmedFacts: event.confirmedFacts,
    atomicFacts: event.atomicFacts,
  });
  if (!titleFact.ok) {
    return { draft: null, event, failure: titleFact.reason || "HOLD_TITLE_FACT_CONTRADICTION" };
  }

  const bodyText = bodyOf(parsed);
  const category = classifyCategory(parsed.title, bodyText, cluster.categoryHint);
  const country = cluster.primaryCountry === "OTHER" ? "US" : cluster.primaryCountry;
  const region =
    country === "INTL"
      ? "world"
      : V2_REGION_BY_COUNTRY[country as V2TargetCountry] || "united-states";

  const primarySource = research.sourcesUsed[0];
  const now = new Date().toISOString();
  const fullText = `${parsed.lead}\n${parsed.sections.map((s) => `${s.heading} ${s.body}`).join("\n")}`;

  const draft: V2DraftArticle = {
    clusterId: cluster.clusterId,
    title: parsed.title,
    seoTitle: parsed.seoTitle,
    metaDescription: parsed.metaDescription,
    excerpt: parsed.excerpt,
    lead: parsed.lead,
    sections: parsed.sections,
    category,
    region,
    primaryCountry: country as V2TargetCountry | "INTL",
    secondaryCountries: cluster.secondaryCountries,
    international: cluster.international,
    tags: parsed.tags,
    keywords: parsed.keywords,
    thumbnail: "",
    images: [],
    imageAlt: parsed.imageAlt,
    sourceUrl: primarySource.url,
    sourceName: primarySource.name,
    sources: research.sourcesUsed,
    claims: research.claims,
    wordCount: wordCount(fullText),
    qualityScore: 0,
    importanceScore: cluster.importance,
    fillerDetected: false,
    duplicateRisk: "low",
    factualConfidence: event.independentSourceCount >= 2 ? "high" : "medium",
    verifiedFactCount: event.confirmedFacts.length,
    multiSupportedFactCount: event.factSupport?.multiSupportedFacts || 0,
    independentSourceCount: event.independentSourceCount,
    primarySourceCount: event.primarySourceCount,
    dominantSourceRatio: event.factSupport?.dominantSourceRatio,
    event,
    internalLinks: [],
    status: "DRAFT",
    proposedSlug: proposedSlug(parsed.title),
    createdAt: now,
    updatedAt: now,
  };

  return {
    draft,
    event,
    writerMeta: {
      rewriteAttempts: rewritten.attempts,
      planSimilarity: plan.similarityToSources,
      planReplanned: plan.replanned,
      multiSupportedCoreFacts: multiCore,
    },
  };
}
