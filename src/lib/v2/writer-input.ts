/**
 * Sanitized writer input — semantic facts only; no source expression.
 */

import type { AtomicFact } from "./facts";
import type { ArticlePlan } from "./article-plan";

/** Minimal event shape for writer sanitization (avoids runtime import from event.ts). */
export type WriterEventLike = {
  eventId: string;
  country: string;
  topic?: string;
  entities: string[];
  atomicFacts: AtomicFact[];
  conflictingFacts: { subject?: string; predicate?: string }[];
  unknowns: string[];
  sourceUrls: string[];
  safeQuotes: { quote: string; speaker?: string }[];
  factSupport?: {
    multiSupportedCoreFacts: number;
    multiSupportedFacts: number;
    dominantSourceRatio: number;
  };
};

/** Schema of the object the writer is allowed to see. */
export type SanitizedWriterInput = {
  eventId: string;
  country: string;
  categoryHint?: string;
  entities: string[];
  locations: string[];
  dates: string[];
  numbers: string[];
  eventSpine: SemanticFactRecord[];
  coreFacts: SemanticFactRecord[];
  supportingFacts: SemanticFactRecord[];
  contextFacts: SemanticFactRecord[];
  statusFacts: SemanticFactRecord[];
  uncertaintyFacts: SemanticFactRecord[];
  conflicts: string[];
  unknowns: string[];
  attributionSourceIds: string[];
  verifiedOutcomes: string[];
  quotes: SanitizedQuote[];
  articlePlan: ArticlePlan;
  factSupportSummary: {
    multiSupportedCoreFacts: number;
    multiSupportedFacts: number;
    dominantSourceRatio: number;
  };
};

export type SemanticFactRecord = {
  id: string;
  subject: string;
  predicate: string;
  object: string;
  qualifiers: string[];
  location: string | null;
  date: string | null;
  numericValue: string | null;
  unit: string | null;
  status: string | null;
  confidence: number;
  role: AtomicFact["role"];
  supportingSourceIds: string[];
  support: "multi" | "single";
};

export type SanitizedQuote = {
  id: string;
  speaker?: string;
  text: string;
  attributionRequired: true;
  editorialUse: "optional_attributed_only";
};

const EXPRESSIVE =
  /\b(stunning|dramatic|bombshell|devastating|unprecedented|shocking|firestorm|backlash|slammed|blasted|torched|warned that|conditions are expected|along the coastline|prepare for|heavy rains|flooding and|rip current conditions)\b/i;

const MAX_OBJECT_TOKENS = 8;
const MAX_FIELD_CHARS = 72;

/** Collapse an atomic fact into a minimal semantic record (no prose sentences). */
export function toSemanticFact(f: AtomicFact): SemanticFactRecord {
  const roles = f.semanticRoles;
  const roleObject = roles ? [roles.patient, roles.target, roles.resultStatus].filter(Boolean).join(" · ") : f.object;
  const object = sanitizeObjectField(roleObject);
  const nums = f.numericValues || [];
  const unitMatch = nums[0]?.match(/(percent|%|million|billion|trillion|bn|m)$/i);
  return {
    id: f.id,
    subject: clipTokens(sanitizeObjectField(roles?.actor || f.subject), 5),
    predicate: (roles?.modality && roles.modality !== "factual"
      ? `${f.predicate} (${roles.modality})`
      : f.predicate
    )
      .replace(/_/g, " ")
      .slice(0, 48),
    object,
    qualifiers: [
      roles?.evidenceType && roles.evidenceType !== "OBSERVED_FACT" ? `type:${roles.evidenceType}` : null,
      roles?.modality && roles.modality !== "factual" ? `modality:${roles.modality}` : null,
      roles?.polarity && roles.polarity !== "affirmative" ? `polarity:${roles.polarity}` : null,
      roles?.dateType && roles.dateType !== "unknown" ? `dateType:${roles.dateType}` : null,
      f.date ? `when:${f.date}` : null,
      f.location ? `where:${f.location}` : null,
      roles?.organization ? `org:${roles.organization}` : null,
      roles?.attributionSpeaker ? `attr:${roles.attributionSpeaker}` : null,
      ...nums.slice(0, 3).map((n) => `num:${n}`),
    ].filter(Boolean) as string[],
    location: f.location,
    date: f.date,
    numericValue: nums[0] ? nums[0].replace(/(percent|%|million|billion|trillion|bn|m)$/i, "").trim() : null,
    unit: unitMatch ? unitMatch[1] : null,
    status: f.role === "status" ? "ongoing_or_expected" : f.role === "uncertainty" ? "unconfirmed" : null,
    confidence: Number(f.confidence.toFixed(2)),
    role: f.role,
    supportingSourceIds: f.sourceIds.map((_, i) => `S${i + 1}`),
    support: f.sourceIds.length >= 2 ? "multi" : "single",
  };
}

function sanitizeObjectField(raw: string): string {
  let t = raw
    .replace(EXPRESSIVE, " ")
    .replace(/\b(that|which|who|whom|whose)\b[^,]{0,40}/gi, " ")
    .replace(/["“”']/g, " ")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Drop leading articles / fragments that recreate wire prose
  t = t.replace(/^(the|a|an|of|to|for|with|from)\s+/i, "");
  return clipTokens(t, 5).slice(0, 48);
}

function clipTokens(text: string, n: number): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, n)
    .join(" ");
}

/** True if a field looks like hidden source prose rather than an SPO component. */
export function looksLikeHiddenProse(field: string): boolean {
  // SPO tuples with pipe separators are structured — inspect each field alone
  if (field.includes("|")) {
    return field.split("|").some((part) => looksLikeHiddenProse(part.trim()));
  }
  const words = field.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 14) return true;
  if (words.length >= 12 && /\b(that|which|who|warned that|expected to|along the|across many)\b/i.test(field)) {
    return true;
  }
  if (/[.!?]/.test(field) && words.length >= 8) return true;
  return EXPRESSIVE.test(field) && words.length >= 10;
}

export function sanitizeAtomicFactsForWriter(facts: AtomicFact[]): AtomicFact[] {
  return facts
    .filter((f) => {
      // Never expose role-invalid CORE to the writer
      if (f.role === "core" && f.argumentDirectionValid === false) return false;
      if (f.role === "core" && f.semanticRoles && !f.semanticRoles.argumentDirectionValid) return false;
      if (f.role === "core" && f.semanticRoles?.roleEntailment && f.semanticRoles.roleEntailment !== "SUPPORTED") {
        return false;
      }
      return true;
    })
    .map((f) => {
      const roleObject = f.semanticRoles
        ? [f.semanticRoles.patient, f.semanticRoles.target, f.semanticRoles.resultStatus].filter(Boolean).join(" · ")
        : f.object;
      const object = sanitizeObjectField(roleObject);
      const subject = clipTokens(sanitizeObjectField(f.semanticRoles?.actor || f.subject), 5);
      const claim = [
        subject,
        f.predicate,
        object,
        f.semanticRoles?.evidenceType && f.semanticRoles.evidenceType !== "OBSERVED_FACT"
          ? `type:${f.semanticRoles.evidenceType}`
          : null,
        f.semanticRoles?.modality && f.semanticRoles.modality !== "factual"
          ? `modality:${f.semanticRoles.modality}`
          : null,
        f.date ? `date:${f.date}` : null,
        f.semanticRoles?.dateType && f.semanticRoles.dateType !== "unknown"
          ? `dateType:${f.semanticRoles.dateType}`
          : null,
        f.location ? `loc:${f.location}` : null,
        f.numericValues.length ? `nums:${f.numericValues.join(",")}` : null,
      ]
        .filter(Boolean)
        .join(" | ")
        .slice(0, 160);
      const { provenance: _p, ...rest } = f as AtomicFact & { provenance?: unknown };
      return {
        ...rest,
        subject,
        object,
        claim,
        // Keep role metadata; strip passage provenance
        semanticRoles: f.semanticRoles
          ? { ...f.semanticRoles, roleEntailment: f.semanticRoles.roleEntailment }
          : undefined,
      };
    });
}

export function buildSanitizedWriterInput(input: {
  event: WriterEventLike;
  plan: ArticlePlan;
  verifiedOutcomes: string[];
}): SanitizedWriterInput {
  const facts = sanitizeAtomicFactsForWriter(input.event.atomicFacts);
  const semantic = facts.map(toSemanticFact);
  const byRole = (role: AtomicFact["role"]) => semantic.filter((f) => f.role === role);
  const locations = [...new Set(semantic.map((f) => f.location).filter(Boolean))] as string[];
  const dates = [...new Set(semantic.map((f) => f.date).filter(Boolean))] as string[];
  const numbers = [...new Set(semantic.flatMap((f) => (f.numericValue ? [f.numericValue] : [])))];

  // Do not pass full quote strings into generation — they leak distinctive source expression.
  // Represent as attributed-quote slots with topic keywords only; exact text withheld from writer.
  const quotes: SanitizedQuote[] = (input.event.safeQuotes || []).slice(0, 2).map((q, i) => {
    const topic = q.quote
      .split(/\s+/)
      .filter((w) => w.length > 4)
      .filter((w) => !/^(that|which|about|their|there|would|could|should)$/i.test(w))
      .slice(0, 6)
      .join(" ");
    return {
      id: `Q${i + 1}`,
      speaker: q.speaker,
      text: `[WITHHELD — paraphrase fact; if exact quote required use attributed form only] topic≈${topic}`,
      attributionRequired: true as const,
      editorialUse: "optional_attributed_only" as const,
    };
  });

  const support = input.event.factSupport;
  return {
    eventId: input.event.eventId,
    country: input.event.country,
    categoryHint: input.event.topic,
    entities: input.event.entities.slice(0, 12),
    locations,
    dates,
    numbers,
    eventSpine: semantic.filter((f) => f.support === "multi").slice(0, 8),
    coreFacts: byRole("core"),
    supportingFacts: byRole("detail"),
    contextFacts: byRole("context"),
    statusFacts: byRole("status"),
    uncertaintyFacts: byRole("uncertainty"),
    conflicts: input.event.conflictingFacts.map((c) => `${c.subject || ""} ${c.predicate || ""}`.trim()).filter(Boolean),
    unknowns: input.event.unknowns,
    attributionSourceIds: input.event.sourceUrls.map((_, i) => `S${i + 1}`),
    verifiedOutcomes: input.verifiedOutcomes,
    quotes,
    articlePlan: input.plan,
    factSupportSummary: {
      multiSupportedCoreFacts: support?.multiSupportedCoreFacts || 0,
      multiSupportedFacts: support?.multiSupportedFacts || 0,
      dominantSourceRatio: support?.dominantSourceRatio || 0,
    },
  };
}

function formatFactLine(f: SemanticFactRecord): string {
  const bits = [
    `${f.subject} | ${f.predicate} | ${f.object}`,
    f.date ? `when=${f.date}` : null,
    f.location ? `where=${f.location}` : null,
    f.numericValue ? `num=${f.numericValue}${f.unit ? f.unit : ""}` : null,
    f.status ? `status=${f.status}` : null,
    `[${f.support}|c=${f.confidence}]`,
  ].filter(Boolean);
  return `- ${bits.join(" · ")}`;
}

/** Prompt body from sanitized schema — never includes source paragraphs or headlines. */
export function formatSanitizedWriterPrompt(input: SanitizedWriterInput): string {
  const block = (label: string, facts: SemanticFactRecord[]) =>
    facts.length ? `${label}:\n${facts.map(formatFactLine).join("\n")}` : null;

  const sections = [
    block("EVENT_SPINE (multi-supported)", input.eventSpine),
    block("CORE", input.coreFacts),
    block("SUPPORTING", input.supportingFacts),
    block("STATUS", input.statusFacts),
    block("CONTEXT", input.contextFacts),
    block("UNCERTAINTY", input.uncertaintyFacts),
  ]
    .filter(Boolean)
    .join("\n\n");

  const quotes = input.quotes.length
    ? input.quotes
        .map(
          (q) =>
            `- ${q.id} speaker=${q.speaker || "unknown"} (MUST attribute; use only inside quotation marks if used): ${q.text}`,
        )
        .join("\n")
    : "(none — do not invent quotes)";

  const plan = input.articlePlan;
  const planLines = [
    `LEDE: ${plan.ledeFocus}`,
    `SECTION_2: ${plan.section2}`,
    `SECTION_3: ${plan.section3}`,
    `SECTION_4: ${plan.section4}`,
    `SECTION_5: ${plan.section5}`,
    `FORBIDDEN_PROGRESSION_HINT: do not mirror source order; follow this plan only`,
  ].join("\n");

  return `EVENT_ID: ${input.eventId}
COUNTRY: ${input.country}
CATEGORY: ${input.categoryHint || "n/a"}
ENTITIES: ${input.entities.join(", ") || "n/a"}
LOCATIONS: ${input.locations.join(", ") || "n/a"}
DATES: ${input.dates.join(", ") || "n/a"}
NUMBERS: ${input.numbers.join(", ") || "n/a"}
FACT_SUPPORT: core_multi=${input.factSupportSummary.multiSupportedCoreFacts} multi=${input.factSupportSummary.multiSupportedFacts} dominance=${input.factSupportSummary.dominantSourceRatio}
ATTRIBUTION_IDS: ${input.attributionSourceIds.join(", ")}
VERIFIED_OUTCOMES (title may only assert these): ${
    input.verifiedOutcomes.length
      ? input.verifiedOutcomes.join(", ")
      : "(none — avoid wins/loses/dies/approves/rejects/launches in the title)"
  }

INDEPENDENT_ARTICLE_PLAN (follow this order — derived from fact graph, not any source):
${planLines}

SEMANTIC_FACTS (rebuild language from components; never echo as sentences):
${sections || "(insufficient)"}

QUOTES (optional; attributed exact wording only; do not build the article around them):
${quotes}

CONFLICTS: ${input.conflicts.length ? input.conflicts.join("; ") : "none"}
UNKNOWNS: ${input.unknowns.length ? input.unknowns.join("; ") : "none"}

WRITING RULES:
- Use your own sentence construction from semantic components only.
- Do not reproduce distinctive wording from any source.
- Do not reconstruct any source's paragraph sequence.
- Do not synonym-spin source phrasing.
- Prefer simple factual language where facts do not require elaborate expression.
- Title from VERIFIED_OUTCOMES and CORE facts only.
- Do not invent facts, motives, or quotes.`;
}

/** Fail closed if writer prompt still contains source paragraph text. */
export function detectSourceProseLeak(prompt: string, sourceParas: string[]): {
  leaked: boolean;
  sample?: string;
} {
  for (const para of sourceParas) {
    const slice = para.replace(/\s+/g, " ").trim();
    if (slice.length < 80) continue;
    // Verbatim long slice
    if (prompt.includes(slice.slice(0, 80))) {
      return { leaked: true, sample: slice.slice(0, 80) };
    }
    // 14+ consecutive words from a source paragraph → expression leak
    const words = slice.split(/\s+/);
    for (let i = 0; i + 14 <= words.length; i++) {
      const window = words.slice(i, i + 14).join(" ");
      if (prompt.includes(window)) {
        return { leaked: true, sample: window };
      }
    }
  }
  // Only inspect semantic fact object fields for hidden prose sentences
  const factSection = prompt.split("SEMANTIC_FACTS")[1]?.split("QUOTES")[0] || "";
  for (const line of factSection.split("\n")) {
    if (!line.trim().startsWith("- ") || !line.includes("|")) continue;
    const parts = line.replace(/^-\s*/, "").split("|").map((p) => p.trim());
    // object is typically the 3rd SPO field
    const objectField = parts[2]?.split("·")[0]?.trim() || "";
    if (objectField && looksLikeHiddenProse(objectField)) {
      return { leaked: true, sample: objectField.slice(0, 120) };
    }
  }
  return { leaked: false };
}

export const WRITER_INPUT_SCHEMA_DOC = `{
  eventId, country, categoryHint?, entities[], locations[], dates[], numbers[],
  eventSpine: SemanticFactRecord[],
  coreFacts / supportingFacts / contextFacts / statusFacts / uncertaintyFacts,
  conflicts[], unknowns[], attributionSourceIds[], verifiedOutcomes[],
  quotes: { id, speaker?, text, attributionRequired, editorialUse }[],
  articlePlan: { ledeFocus, section2..5, factIdsBySection, progressionSignature },
  factSupportSummary: { multiSupportedCoreFacts, multiSupportedFacts, dominantSourceRatio }
}
SemanticFactRecord: {
  id, subject, predicate, object, qualifiers[], location, date,
  numericValue, unit, status, confidence, role, supportingSourceIds[], support
}
FORBIDDEN in writer input: source paragraphs, source sentences, scraped descriptions,
source summaries, original headlines, distinctive source phrases, article paragraph order,
source narrative structure.`;
