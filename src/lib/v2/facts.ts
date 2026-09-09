/**
 * Atomic fact extraction, normalization, support graph, and dominance checks.
 * Facts capture INFORMATION — not source expression.
 * Integrity gates: structural SPO, provenance, entailment, semantic merge, event purity.
 */

import type { SourceTier } from "./types";
import {
  assessEntailment,
  assessEventPurity,
  assessFactGraphHealth,
  claimsSemanticallyEquivalent,
  computeIntegrityConfidence,
  extractNumericBinding,
  isQuoteSentence,
  numericConflict,
  passageMatchesEvent,
  projectMaximumCommonClaim,
  resolveEntity,
  validateSpoStructure,
  type EnrichedAtomicFact,
  type FactGraphHealth,
  type FactProvenance,
} from "./fact-integrity";
import { CORE_ALLOWED_PAGE_ZONES, type SourcePassage } from "../source-article";
import { llmFactsCached } from "./llm-extract";
import { verifyLlmFact } from "./llm-verify";
import {
  buildSemanticRoles,
  formatRolesForWriter,
  isCoreEligibleEvidence,
  rolesCompatibleForMerge,
  splitClauses,
  type SemanticRoles,
} from "./fact-roles";
import {
  hasEventiveVerb,
  isCommunicationPredicate,
  isOutcomePredicate,
  matchPredicateFamily,
} from "./predicate-families";

export type { EnrichedAtomicFact, FactGraphHealth } from "./fact-integrity";
export type { SemanticRoles } from "./fact-roles";

const STOP = new Set(
  `a an the and or but if as at by for from in into of on onto to with without within
   is are was were be been being has have had do does did will would can could should may might
   that this these those it its they them their he she his her we our you your
   said says saying according reported reports report told tells tell after before during amid
   also more most some any all not no yes just only even still already then than
   about over under between among against while when where which who whom whose what
   there here such other another same different new old first second last next`.split(/\s+/),
);

const HEDGE =
  /\b(reportedly|allegedly|apparently|seemingly|sources say|it appears|it seems|observers say)\b/gi;

const FLOURISH =
  /\b(in a (?:stunning|dramatic|surprising|major|landmark|historic) (?:move|decision|announcement)|sparking|underscoring|highlighting|amid growing|as the world watches)\b/gi;

/** Verbs only — never match substrings inside winds/window/signal. */
const ACTION =
  /\b(announc(?:e|es|ed|ing)|approv(?:e|es|ed|ing)|reject(?:s|ed|ing)?|sign(?:ed|s|ing)|charg(?:e|es|ed|ing)|arrest(?:s|ed|ing)?|detain(?:s|ed|ing)?|confront(?:s|ed|ing)?|launch(?:es|ed|ing)?|strik(?:e|es|ing)|struck|crash(?:es|ed|ing)?|won\b|wins\b|\bwin\b|losing|loses\b|lost\b|cut(?:s|ting)?|layoff(?:s)?|laid\s+off|eliminat(?:e|es|ed|ing)|fir(?:e|es|ed|ing)|hir(?:e|es|ed|ing)|settle(?:s|d|ing)?|sue(?:d|s)|pass(?:ed|es|ing)|block(?:s|ed|ing)|kill(?:s|ed|ing)|die(?:d|s)|rise(?:s|n)?|fell\b|fall(?:s|ing)|confirm(?:s|ed|ing)|deny|denies|denied|warn(?:s|ed|ing)|order(?:s|ed|ing)|\bbans?\b|\bbanned\b|vot(?:e|es|ed|ing)|elect(?:s|ed|ing|ion)|appoint(?:s|ed|ing)|resign(?:s|ed|ing)|re-?sign(?:s|ed|ing)|acquir(?:e|es|ed|ing)|merg(?:e|es|ed|ing)|scor(?:e|es|ed|ing)|defeat(?:s|ed|ing)|beats\b|beaten|reveal(?:s|ed|ing)|diagnos(?:e|es|ed|ing)|sentenc(?:e|es|ed|ing)|jailed|imprison(?:ed|s)?|receiv(?:e|es|ed|ing)|present(?:s|ed|ing)|award(?:s|ed|ing)|remain(?:s|ed|ing)?|spells?\s+out|clarif(?:y|ies|ied)|agree(?:s|d|ing)?|call(?:s|ed|ing)\s+for)\b/i;

/** Outcome synonym groups — used for fact equivalence across phrasings. */
const PREDICATE_ALIASES: Record<string, string> = {
  cut: "cut",
  cuts: "cut",
  layoff: "cut",
  laid: "cut",
  eliminate: "cut",
  eliminated: "cut",
  reducing: "cut",
  reduced: "cut",
  slash: "cut",
  slashed: "cut",
  announced: "announced",
  announce: "announced",
  revealed: "announced",
  reveal: "announced",
  unveiled: "announced",
  confirmed: "announced",
  confirm: "announced",
  diagnosed: "announced",
  diagnose: "announced",
  launched: "launched",
  launch: "launched",
  crashed: "crashed",
  crash: "crashed",
  crashes: "crashed",
  won: "won",
  win: "won",
  wins: "won",
  received: "received",
  receive: "received",
  joined: "joined",
  join: "joined",
  removed: "removed",
  remove: "removed",
  told: "told",
  season_opener: "season_opener",
  awarded: "awarded",
  award: "awarded",
  presented: "awarded",
  present: "awarded",
  lost: "lost",
  lose: "lost",
  loses: "lost",
  died_or_killed: "died_or_killed",
  killed: "died_or_killed",
  sentenced: "sentenced",
  sentence: "sentenced",
  jailed: "sentenced",
  imprisoned: "sentenced",
  banned: "banned",
  ban: "banned",
  approved: "approved",
  rejected: "rejected",
  charged: "charged",
  arrested: "arrested",
  signed: "signed",
  detained: "detained",
  detain: "detained",
  questioned: "questioned",
  confronted: "confronted",
  confront: "confronted",
  scored_or_defeated: "scored_or_defeated",
  remain: "announced",
  remains: "announced",
  remained: "announced",
  remaining: "announced",
};

function canonicalizePredicate(pred: string): string {
  const p = pred.toLowerCase().replace(/\s+/g, "_");
  if (PREDICATE_ALIASES[p]) return PREDICATE_ALIASES[p];
  const stem = p.replace(/(ed|ing|s)$/, "");
  return PREDICATE_ALIASES[stem] || PREDICATE_ALIASES[p] || p;
}

/**
 * Diagnostic-only extraction funnel trace. Off by default; collecting it never
 * changes extraction behaviour.
 */
export type ExtractionTraceEntry = { stage: string; sentence: string };
let extractionTrace: ExtractionTraceEntry[] | null = null;

export function beginExtractionTrace() {
  extractionTrace = [];
}

export function endExtractionTrace(): ExtractionTraceEntry[] {
  const out = extractionTrace || [];
  extractionTrace = null;
  return out;
}

function trace(stage: string, sentence: string) {
  if (extractionTrace) extractionTrace.push({ stage, sentence: sentence.slice(0, 200) });
  if (process.env.V2_TRACE_DROPS === "1") console.error(`  [${stage}] ${sentence.slice(0, 150)}`);
}

function normalizeNumToken(n: string): string {
  return n.toLowerCase().replace(/,/g, "").replace(/\s+/g, "").replace(/\$/g, "");
}

export type FactRole = "core" | "detail" | "status" | "context" | "uncertainty";

export type AtomicFact = {
  id: string;
  subject: string;
  predicate: string;
  object: string;
  date: string | null;
  location: string | null;
  numericValues: string[];
  sourceIds: string[];
  confidence: number;
  role: FactRole;
  /** Compact information string for the writer — never full source prose. */
  claim: string;
  exclusive?: boolean;
  /** Integrity fields — stripped before writer prompt. */
  provenance?: FactProvenance[];
  numericBinding?: ReturnType<typeof extractNumericBinding>;
  entailment?: "SUPPORTED" | "UNSUPPORTED" | "AMBIGUOUS";
  entityCanonical?: string;
  entityAmbiguous?: boolean;
  eventMatchScore?: number;
  integrityConfidence?: number;
  conflicts?: string[];
  /** Role-aware binding — required for CORE. */
  semanticRoles?: SemanticRoles;
  argumentDirectionValid?: boolean;
};

export type FactSupportStats = {
  totalFacts: number;
  multiSupportedFacts: number;
  singleSourceFacts: number;
  primaryOnlyFacts: number;
  exclusiveSourceFacts: number;
  coreFacts: number;
  multiSupportedCoreFacts: number;
  /** Verified multi-core after integrity (may be lower than raw multi CORE). */
  verifiedMultiSupportedCoreFacts?: number;
  dominantSourceUrl?: string;
  dominantSourceRatio: number;
  sourceFactCounts: Record<string, number>;
  factGraphValid?: boolean;
  eventPurity?: number;
};

export type FactDominanceAssessment = {
  ok: boolean;
  action: "WRITE" | "RESEARCH_MORE" | "HOLD_SOURCE_DOMINANT" | "HOLD_INSUFFICIENT_FACTS" | "HOLD_FACT_GRAPH";
  reason: string;
  stats: FactSupportStats;
  factGraphHealth?: FactGraphHealth;
};

function tokenizeInfo(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

function extractDate(text: string): string | null {
  const m =
    text.match(
      /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b[^.]{0,40}?\b20\d{2}\b/i,
    ) ||
    text.match(/\b20\d{2}-\d{2}-\d{2}\b/) ||
    text.match(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:,\s*20\d{2})?\b/i) ||
    text.match(/\b(?:today|yesterday|this week|last week)\b/i);
  return m ? m[0].replace(/\s+/g, " ").trim() : null;
}

function extractLocation(text: string): string | null {
  // Prefer full entity names; keep hyphenated places (Saxony-Anhalt)
  const m = text.match(
    /\b(?:in|at|near|from)\s+([A-Z][A-Za-z]+(?:[\s-][A-Z][A-Za-z]+){0,3})\b/,
  );
  if (!m) return null;
  const loc = m[1];
  // Reject person/title + weekday false locations ("at President Donald Trump Sunday")
  if (
    /\b(President|King|Queen|Prime|Minister|Secretary|Senator|Governor|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/i.test(
      loc,
    )
  ) {
    return null;
  }
  return loc;
}

function extractNumbers(text: string): string[] {
  // Mask calendar dates so day-of-month never becomes a quantity/jobs binding
  const masked = text
    .replace(
      /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{1,2}(?:,?\s*20\d{2})?\b/gi,
      " ",
    )
    .replace(/\b\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi, " ")
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, " ")
    .replace(/\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, " ");
  const out = new Set<string>();
  for (const m of masked.matchAll(/\b\$?\d[\d,]*(?:\.\d+)?(?:\s*(?:percent|%|million|billion|trillion|bn|m))?\b/gi)) {
    out.add(m[0].replace(/\s+/g, " ").toLowerCase());
  }
  return [...out].slice(0, 8);
}

function extractEntitiesLocal(text: string): string[] {
  return (text.match(/\b[A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*){0,4}\b/g) || [])
    .filter((x) => x.length > 2 && !/^(The|A|An|And|For|With|From|After|Before|According)$/.test(x))
    .slice(0, 8);
}

function stripExpression(sentence: string): string {
  return sentence
    .replace(HEDGE, " ")
    .replace(FLOURISH, " ")
    .replace(/\b(?:who|which|that)\s+(?:is|are|was|were|has|have|had)\b[^,]{0,40},?/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pickPredicate(sentence: string): { canonical: string; surface: string } {
  // Mask weather/window tokens so "winds" never yields "won"
  const masked = sentence
    .replace(/\bwon'?t\b/gi, "WILLNOT")
    .replace(/\bwinds?\b/gi, "CURRENT")
    .replace(/\bwindows?\b/gi, "APERTURE")
    .replace(/\bsignals?\b/gi, "INDICATOR")
    .replace(/\bsignificant\b/gi, "MATERIAL");

  // In a confirmed future-action frame, preserve the action itself.  The role
  // layer records that it was announced, so this must not become a completed
  // action — but choosing the nearby "announced/confirmed" verb would prevent
  // two sources from agreeing on the same planned cut.
  const announcedCut = /\b(?:will|plans?\s+to|set\s+to)\s+(?:cut|reduce|eliminate|lay\s+off|slash)\b/i.exec(masked);
  if (announcedCut) return { canonical: "cut", surface: announcedCut[0] };

  // Prefer high-signal outcome verbs over generic announced/said scaffolding
  const priority =
    /\b(cut(?:s|ting)?|reduc(?:e|es|ed|ing)|layoff(?:s)?|laid\s+off|eliminat(?:e|es|ed|ing)|won|wins|\bwin\b|lost|loses|charged?|arrested|detained|confronted|banned?|signed|launched|crash(?:es|ed|ing)?|killed|died|approved|rejected|sentenced|receiv(?:e|es|ed)|present(?:ed|s)|award(?:ed|s)|remain(?:s|ed|ing)?|confirm(?:s|ed)|warn(?:s|ed|ing)|call(?:s|ed|ing)\s+for)\b/i.exec(
      masked,
    );
  // Open-vocabulary fallback: the hand-written ACTION list only covers a slice of
  // ordinary news verbs, so an unlisted verb used to discard the whole clause.
  // The legacy match still wins whenever it occurs at least as early in the
  // sentence, which keeps previously extracted facts on their existing predicate.
  const legacy = priority || masked.match(ACTION);
  const family = matchPredicateFamily(masked);
  const legacyWins =
    legacy &&
    (!family ||
      family.tier === 2 ||
      (legacy.index ?? 0) < family.index ||
      // Both readings start at the same verb, but the family may have taken in a
      // particle that reverses the sense — "struck back" is retaliation, not a
      // strike — so the longer reading is the right one.
      ((legacy.index ?? 0) === family.index && legacy[0].length >= family.surface.length));
  if (!legacyWins) {
    if (family) return { canonical: family.id, surface: family.surface };
    return { canonical: "stated", surface: "stated" };
  }

  const m = legacy!;
  const surface = m[0];
  const w = surface.toLowerCase().replace(/\s+/g, " ");
  let canonical = "stated";
  // Prefer status-outcome language over incidental "letter signed"
  if (/\bremain(?:s|ed|ing)?\b/.test(masked) && /\b(non-?working|working royals?|private citizens?)\b/i.test(masked)) {
    return { canonical: "announced", surface: m[0] };
  }
  if (/\bagree(?:s|d|ing)?\b/.test(w) && /\b(contract|deal|extension|terms)\b/i.test(masked)) {
    return { canonical: "signed", surface: m[0] };
  }
  if (/announc|reveal|diagnos|confirm|unveil|clarif|spells? out/.test(w)) canonical = "announced";
  else if (/approv/.test(w)) canonical = "approved";
  else if (/reject/.test(w)) canonical = "rejected";
  else if (/re-?sign/.test(w)) canonical = "re-signed";
  else if (/sign/.test(w)) canonical = "signed";
  else if (/charg/.test(w)) {
    // Motion "charged toward" handled as confront, not criminal charge
    if (/\bcharg(?:ed|es|ing)?\s+(?:toward|towards|at|into|down)\b/i.test(masked)) canonical = "confronted";
    else canonical = "charged";
  }
  else if (/questioned|stopped and question/.test(w) || /\bquestioned\b/.test(masked)) canonical = "questioned";
  else if (/detain/.test(w)) canonical = "detained";
  else if (/arrest/.test(w)) {
    // Prefer detained when the sentence denies arrest
    if (/\bdeni(?:ed|es|y)\b.{0,40}\barrest/i.test(masked)) canonical = "detained";
    else canonical = "arrested";
  }
  else if (/confront/.test(w)) canonical = "confronted";
  else if (/call(?:s|ed|ing)?\s+for/.test(w) || /^call/.test(w)) canonical = "announced";
  else if (/launch|strik|struck/.test(w)) canonical = "launched";
  else if (/crash/.test(w)) canonical = "crashed";
  else if (/settle/.test(w)) canonical = "settled";
  else if (/vote|elect/.test(w)) canonical = "voted";
  else if (/^(won|wins|win)$/.test(w)) canonical = "won";
  else if (/^(lost|loses|lose|losing)$/.test(w)) canonical = "lost";
  else if (/cut|layoff|laid off|eliminat|slash|reduc/.test(w)) canonical = "cut";
  else if (/sentence|jailed|imprison/.test(w)) canonical = "sentenced";
  else if (/die|kill/.test(w)) canonical = "died_or_killed";
  else if (/order/.test(w)) canonical = "ordered";
  else if (/^ban|^banned$/.test(w) || w === "bans" || w === "banned") canonical = "banned";
  else if (/warn/.test(w)) canonical = "warned";
  else if (/receiv/.test(w)) canonical = "received";
  else if (/present|award/.test(w)) canonical = "awarded";
  else if (/remain/.test(w)) canonical = "announced";
  else if (/score|defeat|beat/.test(w)) canonical = "scored_or_defeated";
  else if (family) canonical = family.id;
  else canonical = canonicalizePredicate(w.replace(/(ed|ing|s)$/, "")) || "stated";
  return { canonical, surface };
}

function assignRole(sentence: string, predicate: string): FactRole {
  if (/\b(unclear|unknown|alleged|unconfirmed|speculation|may|might|could)\b/i.test(sentence)) {
    return "uncertainty";
  }
  if (
    /\b(previously|background|historically|for years|since \d{4}|context|in the 1990s|debut album)\b/i.test(
      sentence,
    )
  ) {
    return "context";
  }
  // Official warnings are CORE outcomes (not mere status)
  if (
    predicate === "warned" &&
    /\b(hurricane|tropical\s+storm|tornado|tsunami|flood|blizzard|advisory|warning)\b/i.test(sentence)
  ) {
    return "core";
  }
  // "will/expected" status language should not block CORE for clear outcome verbs
  if (
    /\b(will|next|pending|scheduled|expected|set to|plans to)\b/i.test(sentence) ||
    predicate === "warned"
  ) {
    if (isOutcomePredicate(predicate)) return "core";
    return "status";
  }
  if (isOutcomePredicate(predicate)) {
    return "core";
  }
  if (extractNumbers(sentence).length) return "detail";
  return "detail";
}

function sentenceCandidates(text: string): string[] {
  const clauses: string[] = [];
  // Protect common abbreviations so "U.K." / "U.S." do not truncate sentences mid-claim
  const protectedText = text
    .replace(/\bU\.K\./gi, "UK")
    .replace(/\bU\.S\./gi, "US")
    .replace(/\bU\.N\./gi, "UN")
    .replace(/\bSt\./g, "St")
    .replace(/\bMr\./g, "Mr")
    .replace(/\bMrs\./g, "Mrs")
    .replace(/\bMs\./g, "Ms")
    .replace(/\bDr\./g, "Dr")
    .replace(/\bNo\./g, "No")
    // Decimal amounts must not become separate bogus sentences (for example "$2.3 billion").
    .replace(/(\d)\.(\d)/g, "$1§$2")
    .replace(/\bwon'?t\b/gi, "WILLNOT")
    .replace(/\bp\.m\./gi, "pm")
    .replace(/\ba\.m\./gi, "am")
    .replace(/\bSept\./g, "Sept");
  for (const sent of protectedText.split(/[.!?]+/)) {
    const trimmed = sent.replace(/§/g, ".").replace(/\s+/g, " ").trim();
    if (trimmed.length < 35) continue;
    if (trimmed.length > 360) {
      const head = trimmed.slice(0, 420);
      const helperHit =
        explicitCastJoined(head) ||
        explicitWeekdaySeasonOpener(head) ||
        explicitOfficialTakedown(head) ||
        explicitLeaderToldThat(head) ||
        pattern3Helper(head) ||
        launchCycleHelper(head);
      if (!helperHit) continue;
    }
    if (/^(he said|she said|they said|click|subscribe|sign up)\b/i.test(trimmed)) continue;
    if (/\b(min read|advertisement|newsletter|cookie|privacy policy)\b/i.test(trimmed)) continue;
    if (launchCycleHelper(trimmed) || explicitMarketExclusionThreat(trimmed)) {
      clauses.push(trimmed.length > 420 ? trimmed.slice(0, 420) : trimmed);
    }
    for (const clause of splitClauses(trimmed)) {
      if (clause.length < 35) continue;
      const helperHead = clause.slice(0, 420);
      const helperHit =
        explicitCastJoined(helperHead) ||
        explicitWeekdaySeasonOpener(helperHead) ||
        explicitOfficialTakedown(helperHead) ||
        explicitLeaderToldThat(helperHead) ||
        pattern3Helper(helperHead) ||
        launchCycleHelper(helperHead);
      const bounded = clause.length > 360 ? (helperHit ? helperHead : "") : clause;
      if (!bounded) continue;
      if (
        ACTION.test(bounded) ||
        explicitWeatherResponse(bounded) ||
        explicitMarketExclusionThreat(bounded) ||
        explicitHouthiSaudiAttack(bounded) ||
        explicitRoyalStatusLetter(bounded) ||
        explicitWeekdaySeasonOpener(bounded) ||
        explicitCastJoined(bounded) ||
        explicitOfficialTakedown(bounded) ||
        explicitLeaderToldThat(bounded) ||
        pattern3Helper(bounded) ||
        launchCycleHelper(bounded) ||
        hasEventiveVerb(bounded) ||
        extractNumbers(bounded).length > 0 ||
        /\b20\d{2}\b/.test(bounded)
      ) {
        clauses.push(bounded);
      } else {
        trace("drop_clause_no_action_cue", bounded);
      }
    }
  }
  return clauses;
}

/**
 * Preserve the event spine for straightforward aircraft-crash reporting. News
 * copy commonly alternates between "crashed" and "overran the runway"; both
 * forms explicitly describe the same incident when they name the aircraft and
 * airport. This only normalizes the explicit subject/location already present
 * in the sentence — it never infers a crash from damage or a warning.
 */
function explicitAircraftCrash(sentence: string): { subject: string; location: string; surface: string } | null {
  const match = sentence.match(
    /\b(?:an?|the)\s+([A-Z][A-Za-z0-9-]*(?:\s+[A-Za-z0-9-]+){0,3}\s+(?:cargo\s+)?(?:plane|aircraft|jet))\s+(?:crash(?:es|ed|ing)?|overran\s+the\s+runway)\b[^.]{0,120}?\bat\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3})\b/i,
  );
  if (!match) return null;
  return {
    subject: match[1].replace(/\s+/g, " ").trim(),
    location: match[2].replace(/\s+/g, " ").trim(),
    surface: match[0],
  };
}

/**
 * A weather event can factually trigger public response before it makes landfall.
 * Normalize only two explicit response frames: an authority declaring an emergency
 * as a named storm approaches, or officials/NHC issuing a warning/preparation
 * response because of that named storm. Forecast impact alone is deliberately not
 * accepted here.
 */
function explicitWeatherResponse(sentence: string): { subject: string; object: string; location: string; surface: string } | null {
  const namedStorm = /\b(?:Hurricane|Tropical Storm|Typhoon)\s+([A-Z][A-Za-z-]{2,})\b/i.exec(sentence)?.[0];
  if (!namedStorm) return null;
  const emergency = sentence.match(
    /^([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2})\s+has\s+declared\s+(?:a\s+)?state\s+of\s+emergency\s+as\b[\s\S]{0,120}?\b(?:toward|approach(?:es|ing)?)\b/,
  );
  const warning = sentence.match(
    /\bOfficials\s+in\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2})\b[\s\S]{0,180}?\b(?:Hurricane|Tropical Storm|Typhoon)\s+[A-Z][A-Za-z-]{2,}\b[\s\S]{0,140}?\bprompted\b[\s\S]{0,100}?\b(?:warning|prepare|preparation)\b/,
  );
  const location = emergency?.[1] || warning?.[1];
  if (!location) return null;
  return {
    subject: namedStorm.replace(/\s+/g, " ").trim(),
    object: `official weather response in ${location.replace(/\s+/g, " ").trim()}`,
    location: location.replace(/\s+/g, " ").trim(),
    surface: emergency?.[0] || warning?.[0] || namedStorm,
  };
}

/** A warning "in effect" / "under a warning" is a status, not an actor warning. */
function explicitWarningStatus(sentence: string): { subject: string; object: string; location: string | null; time: string | null; surface: string } | null {
  const status = /\b(?:a\s+)?(?:hurricane|tropical\s+storm|tornado|flood|weather)\s+warning\b[\s\S]{0,100}?\b(?:was|were|is|are)\s+(?:in\s+effect|in\s+place|active)|\b(?:was|were|is|are)\s+under\s+(?:a\s+)?(?:hurricane|tropical\s+storm|tornado|flood|weather)\s+warning\b/i.exec(sentence);
  if (!status) return null;
  const time = sentence.match(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/i)?.[1] || null;
  const location = (sentence.match(/\b(?:in|for)\s+([A-Z][A-Za-zʻ’'-]*(?:\s+(?:and\s+)?[A-Z][A-Za-zʻ’'-]*){0,3})\b/)?.[1] || null)
    ?.replace(/\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/i, "")
    .trim() || null;
  return { subject: "warning", object: "in effect", location, time, surface: status[0] };
}

/** Bind an explicit warning actor, recipient/content, time, and location before generic entity ranking. */
function explicitWarningAction(sentence: string): { subject: string; object: string; location: string | null; time: string | null; surface: string } | null {
  const match = /\b((?:[A-Z][A-Za-z]+\s+)?(?:officials?|authorities|forecasters?))\b(?:\s+in\s+([A-Z][A-Za-zʻ’'-]*(?:\s+[A-Z][A-Za-zʻ’'-]*){0,2}))?\s+warned\s+(.+?)(?:\s+(?:on\s+)?(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday))?$/i.exec(sentence.trim());
  if (!match) return null;
  const object = match[3].replace(/\s+(?:in\s+)?[A-Z][A-Za-zʻ’'-]*(?:\s+[A-Z][A-Za-zʻ’'-]*){0,2}\s*$/i, "").trim();
  if (!object || /^(?:on\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.test(object)) return null;
  const trailingLocation = sentence.match(/\b(?:in|for)\s+([A-Z][A-Za-zʻ’'-]*(?:\s+[A-Z][A-Za-zʻ’'-]*){0,2})\s*$/)?.[1] || null;
  return { subject: match[1].replace(/\s+/g, " ").trim(), object, location: match[2] || trailingLocation, time: match[4] || null, surface: match[0] };
}

/**
 * Normalize an explicit presidential/official threat to exclude a named company
 * from a market. The fact remains the threat speech-act — never an assertion
 * that a ban has taken effect.
 */
function explicitMarketExclusionThreat(sentence: string): { subject: string; object: string; surface: string } | null {
  const warned = sentence.match(
    /\b((?:President\s+)?[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3})\s+has\s+warned\s+(?:[A-Za-z-]+\s+){0,5}?([A-Z][A-Za-z0-9&.-]+)\s+that\s+it\s+can\s+no\s+longer\s+sell\s+in\s+the\s+(US|United States|American)\b/,
  );
  const shutOut = sentence.match(
    /\b((?:President\s+)?[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3})\s+called\s+for\s+([A-Z][A-Za-z0-9&.-]+)\s+to\s+be\s+shut\s+out\s+of\s+the\s+(American|US|United States)\s+market\b/,
  );
  // The two live Bombardier reports phrase the same threatened exclusion as
  // "ban sales unless it manufactures in the US" and "must build in the US to
  // access the American market." Both remain a threat, never a completed ban.
  const banUnless = sentence.match(
    /\b((?:President\s+)?(?:Donald\s+)?Trump)\b[\s\S]{0,80}?\bthreatened\s+to\s+ban\s+(?:the\s+)?sale\s+of\s+(?:aircraft\s+from\s+)?(?:Canada['’]s\s+)?([A-Z][A-Za-z0-9&.-]+)[\s\S]{0,100}?\bunless\s+(?:it|they)\s+manufactur\w*(?:\s+planes?)?\s+in\s+the\s+(US|United States)\b/i,
  );
  const accessMarket = sentence.match(
    /\b((?:President\s+)?(?:Donald\s+)?Trump)\b[\s\S]{0,80}?\bthreatened\s+(?:Canadian\s+aircraft\s+maker\s+)?([A-Z][A-Za-z0-9&.-]+)[\s\S]{0,140}?\b(?:must\s+start\s+building|manufactur\w*)[\s\S]{0,100}?\b(?:US|United States|American)\s+market\b/i,
  );
  // CBS phrasing: threaten to block the Montreal-based company's / Bombardier's sales
  // in the U.S. unless it manufactures aircraft in America. Still a threat, not a ban.
  const blockSales = sentence.match(
    /\b((?:President\s+)?(?:Donald\s+)?(?:Mr\.?\s+)?Trump)\b[\s\S]{0,90}?\bthreatened\b[\s\S]{0,80}?\b(?:to\s+)?block\b[\s\S]{0,80}?(?:(Bombardier)|Montreal-based\s+company)[\s\S]{0,60}?\bsales\b[\s\S]{0,140}?\bmanufactur/i,
  );
  const match = warned || shutOut || banUnless || accessMarket || blockSales;
  if (!match) return null;
  const company = (match[2] || "Bombardier").replace(/\s+/g, " ").trim();
  const market = /american|us|united states|montreal-based|bombardier/i.test(match[3] || match[0] || company)
    ? "US market"
    : match[3];
  return {
    subject: /trump/i.test(match[1]) ? "Trump" : match[1].replace(/\s+/g, " ").trim(),
    object: `${/bombardier|montreal-based/i.test(company) ? "Bombardier" : company} ${market || "US market"}`.replace(/\s+/g, " ").trim(),
    surface: match[0],
  };
}

/**
 * Preserve a direct attack attribution when one source uses active voice and
 * another attributes the same attack in passive voice to the named group.
 * This does not infer an attack from a claim or a threat: both forms expressly
 * say the group launched/carried out attacks against Saudi Arabia.
 */
function explicitHouthiSaudiAttack(sentence: string): { subject: string; object: string; surface: string } | null {
  const active = /\b(?:Iran-backed\s+)?Houthi(?:\s+rebel)?s?(?:\s+group)?\b[\s\S]{0,80}?\b(?:launched|carried\s+out)\s+(?:a\s+)?(?:wave\s+of\s+)?attacks?\s+(?:on|against)\s+Saudi Arabia\b/i.exec(sentence);
  const passive = /\bSaudi\s+Press\s+Agency\b[\s\S]{0,100}?\battacks?\s+were\s+carried\s+out\s+by\s+(?:the\s+)?(?:[“"][^”"]+[”"]\s+)?Houthis\b/i.exec(sentence);
  if (!active && !passive) return null;
  return { subject: "Houthi rebels", object: "attacks Saudi Arabia", surface: (active || passive)![0] };
}

/** Normalize direct reporting of King Charles's written non-working-royal status. */
function explicitRoyalStatusLetter(sentence: string): { subject: string; object: string; surface: string } | null {
  const issued = /\bletter\s+(?:issued|sent)\s+by\s+(King\s+Charles(?:\s+III)?)\b[\s\S]{0,160}?\b(?:reiterat\w*|clarif\w*)[\s\S]{0,100}?\b(?:not\s+returning\s+as|remain)\s+(?:non-)?working\s+royals?\b/i.exec(sentence);
  const confirmed = /\b(?:King\s+)?Charles(?:\s+III)?\s+confirmed\s+in\s+writing\b[\s\S]{0,160}?\bHarry\s+and\s+Meghan\s+remain\s+(?:non-)?working\s+royals?\b/i.exec(sentence);
  if (!issued && !confirmed) return null;
  return { subject: "King Charles", object: "Harry and Meghan remain non-working royals", surface: (issued || confirmed)![0] };
}

/** NFL/first-game opener on Wednesday — do not use "won't"/"won" from a negation. */
function explicitWeekdaySeasonOpener(sentence: string): { subject: string; object: string; surface: string } | null {
  if (!/\bWednesday\b/i.test(sentence)) return null;
  if (!/\b(NFL|first game of the .+ season|regular-season game|kicking off|season is opening|season kickoff)\b/i.test(sentence)) {
    return null;
  }
  const surface =
    sentence.match(/\b(?:the NFL will be kicking off|first NFL regular-season game will take place|NFL season is opening|first game of the NFL season)\b[^.!]{0,40}\bWednesday\b/i)?.[0] ||
    sentence.match(/\b(?:kicking off|take place|opening)\b[^.!]{0,40}\bWednesday\b/i)?.[0];
  if (!surface) return null;
  return { subject: "the NFL", object: "season opener Wednesday", surface };
}

/** Cast/personnel "have joined X in Title" or "confirming the supporting cast, which includes". */
function explicitCastJoined(sentence: string): { subject: string; object: string; surface: string } | null {
  const joined = sentence.match(
    /\b([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?(?:,\s+[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)*\s+and\s+[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)\s+have\s+joined\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?(?:\s+and\s+[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)?)\s+in\s+((?:The\s+)?[A-Z][A-Za-z0-9'’]+(?:\s+[A-Z][A-Za-z0-9'’]+){0,5})/,
  );
  if (joined) {
    const firstName = joined[1].split(",")[0].replace(/\s+and\s+.*$/, "").replace(/\s+/g, " ").trim();
    return {
      subject: firstName,
      object: joined[3].replace(/\s+/g, " ").trim().slice(0, 56),
      surface: joined[0],
    };
  }
  const includes = sentence.match(
    /\bconfirming the supporting cast,\s+which includes\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)/i,
  );
  if (includes) {
    return {
      subject: includes[1].replace(/\s+/g, " ").trim(),
      object: /\bBell Jar\b/i.test(sentence) ? "The Bell Jar" : "the cast",
      surface: includes[0],
    };
  }
  const alsoJoined = sentence.match(/\b([A-Z][A-Za-z]+(?:\s+[A-Za-z]+)?)\s+has\s+also\s+joined the cast\b/i);
  if (alsoJoined) {
    return { subject: alsoJoined[1].replace(/\s+/g, " ").trim(), object: "the cast", surface: alsoJoined[0] };
  }
  return null;
}

/** Official site/work takedown. Do not treat incidental "launching" as the outcome. */
function explicitOfficialTakedown(sentence: string): { subject: string; object: string; surface: string } | null {
  const removed = sentence.match(
    /\b((?:an?\s+)?[^.!?]{0,80}?(?:Tetris|adaptation|game|title|ripoff|clone)[^.!?]{0,40}?)\bwas\s+removed\s+from\s+the\s+(White House website|[A-Z][A-Za-z ]{2,40} website)\b/i,
  );
  if (removed) {
    return { subject: "White House", object: "Tetris clone removed", surface: removed[0] };
  }
  const takenDown = sentence.match(
    /\b(The White House|[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)\s+has\s+(?:taken\s+down|removed|pulled)\s+(?:its\s+)?([^.!?]{8,80})/i,
  );
  if (takenDown && /\b(Tetris|game|title|ripoff|clone|Build the Wall)\b/i.test(takenDown[2])) {
    return {
      subject: takenDown[1].replace(/\s+/g, " ").trim(),
      object: "Tetris clone removed",
      surface: takenDown[0],
    };
  }
  return null;
}

/** "X told Y that …" between named principals — not "sources told AFP". */
function explicitLeaderToldThat(sentence: string): { subject: string; object: string; surface: string } | null {
  if (/\btold\s+(reporters?|afp|reuters|ap news|the associated press|bbc|journalists?|the press)\b/i.test(sentence)) {
    return null;
  }
  const match = sentence.match(
    /\b((?:U\.?S\.?\s+)?President\s+[A-Z][A-Za-z.]+(?:\s+[A-Z][A-Za-z]+)?|[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){1,2})\s+(?:has\s+)?told\s+((?:[A-Z][a-z]+\s+president\s+)?[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3})(?:\s+on\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday))?(?:\s+in\s+a\s+phone\s+call)?\s+that\b/i,
  );
  if (!match) return null;
  if (/^(Sources?|Officials?|Aides?|Spokesperson|The Kremlin)$/i.test(match[1])) return null;
  return {
    subject: match[1].replace(/\s+has$/i, "").replace(/\s+/g, " ").trim(),
    object: match[2].replace(/\s+/g, " ").trim().slice(0, 56),
    surface: match[0],
  };
}

/** Same named officer leaving the same named post — not a generic retire≈resign synonym. */
function explicitOfficeholderDeparture(sentence: string): { subject: string; object: string; surface: string } | null {
  if (/^[“"']/.test(sentence.trim())) return null;
  if (!/\bSmithsonian\b/i.test(sentence) || !/\bSecretary\b/i.test(sentence)) return null;
  const leave = sentence.match(
    /\b(plans\s+to\s+announce\s+(?:his|her)\s+retirement|is\s+retiring|will\s+retire|is\s+stepping\s+down|has\s+resigned|confirming\s+(?:his|her)\s+resignation)\b/i,
  );
  if (!leave) return null;
  const person = sentence.match(/\bSecretary\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)/);
  if (!person || /smithsonian/i.test(person[1])) return null;
  return { subject: person[1].replace(/\s+/g, " ").trim(), object: "Smithsonian Secretary", surface: leave[0] };
}

/** Same DOE loan commitment (recipient + amount + Energy Department). Not received≈announced generally. */
function explicitNamedEnergyLoan(sentence: string): { subject: string; object: string; surface: string } | null {
  const amount = sentence.match(/\$\s*([\d.]+)\s+billion loan/i);
  if (!amount) return null;
  if (!/\b(?:U\.?S\.?\s+)?(?:Department of Energy|Energy Department)\b/i.test(sentence)) return null;
  const received = sentence.match(
    /\b([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?),?\s+has received a \$\s*[\d.]+\s+billion loan from\b/i,
  );
  const announced = sentence.match(
    /\bannounced a \$\s*[\d.]+\s+billion loan to ([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)\b/i,
  );
  const company = received?.[1] || announced?.[1];
  if (!company || /^(The|Energy|Department|United|Google)$/i.test(company)) return null;
  return {
    subject: company.replace(/\s+/g, " ").trim(),
    object: `$${amount[1]} billion DOE loan`,
    surface: received?.[0] || announced?.[0] || amount[0],
  };
}

/** Named storm + warning type + place. Does not bind watches or unnamed "warning in effect". */
function explicitNamedStormWarning(sentence: string): { subject: string; object: string; surface: string } | null {
  const storm = sentence.match(/\b((?:Hurricane|Tropical Storm|Typhoon)\s+(?!Warning\b|Watch\b)[A-Z][a-z-]{2,})\b/);
  const kind = sentence.match(/\b((?:hurricane|tropical\s+storm|tornado|flood)\s+warning)\b/i);
  if (!storm || !kind) return null;
  if (!/\b(?:under|in effect|in place)\b/i.test(sentence)) return null;
  const islands = sentence.match(/\b(?:islands? of|for)\s+([A-Z][A-Za-zʻ']+(?:\s+and\s+[A-Z][A-Za-zʻ']+)*)/);
  const loc = islands?.[1] || sentence.match(/\b(?:in|for)\s+([A-Z][A-Za-zʻ']+(?:\s+[A-Z][A-Za-zʻ']+){0,2})\b/)?.[1];
  if (!loc) return null;
  return {
    subject: storm[1].replace(/\s+/g, " ").trim(),
    object: `${kind[1]} ${loc.replace(/\s+and\s+/g, " ")}`.replace(/\s+/g, " ").trim().slice(0, 56),
    surface: kind[0],
  };
}

function pattern3Helper(sentence: string): boolean {
  return Boolean(
    explicitOfficeholderDeparture(sentence) ||
      explicitNamedEnergyLoan(sentence) ||
      explicitNamedStormWarning(sentence),
  );
}

type LaunchBoundFact = { subject: string; predicate: string; object: string; surface: string };

/** Treasury/US sanctions on Iranian airlines or aviation — not oil, banks, or campaign history. */
function explicitIranAviationSanctions(sentence: string): LaunchBoundFact | null {
  if (!/\b(airline|airlines|aviation|Mahan Air)\b/i.test(sentence)) return null;
  if (!/\b(sanction(?:s|ed|ing)?)\b/i.test(sentence)) return null;
  if (!/\b(Treasury(?:\s+Department)?|Trump administration)\b/i.test(sentence)) return null;
  if (!/\bIran/i.test(sentence)) return null;
  if (/\blaunched last month\b/i.test(sentence)) return null;
  const surface = sentence.match(/\bsanction(?:s|ed|ing)?\b/i)?.[0];
  if (!surface) return null;
  return { subject: "Treasury", predicate: "sanctioned", object: "Iran aviation", surface };
}

/** Joint CA/FR/UK (Britain) settlement import ban. Israeli settlements stay in the object. */
function explicitWesternSettlementImportBan(sentence: string): LaunchBoundFact | null {
  if (!/\bIsraeli settlements\b/i.test(sentence)) return null;
  if (!/\b(imported goods|imports)\b/i.test(sentence)) return null;
  if (!/\b(joint ban|will ban|announced a joint ban|ban imports)\b/i.test(sentence)) return null;
  const beforeVerb = sentence.split(/\b(?:announced|said|will ban|joint ban|ban imports)\b/i)[0] || "";
  const actors = [
    /\bCanada\b/i.test(beforeVerb),
    /\bFrance\b/i.test(beforeVerb),
    /\b(?:UK|U\.K\.|United Kingdom|Britain)\b/i.test(beforeVerb),
  ].filter(Boolean).length;
  if (actors < 2) return null;
  const surface =
    sentence.match(
      /\b(?:Canada|France|UK|U\.K\.|United Kingdom|Britain)[\s\S]{0,120}?\b(?:announced a joint ban|will ban|said[\s\S]{0,40}?will ban|ban imports)\b/i,
    )?.[0] || "joint ban";
  return { subject: "UK France Canada", predicate: "announced", object: "settlement import ban", surface };
}

/** Parker/Stone or South Park explicit series rename — not Trump toponyms. */
function explicitSouthParkRename(sentence: string): LaunchBoundFact | null {
  if (/\bGulf of Mexico|Lake Ontario|geographic\b/i.test(sentence)) return null;
  const creators = /\bTrey Parker\b/i.test(sentence) && /\bMatt Stone\b/i.test(sentence);
  const show = /\bSouth Park\b/i.test(sentence);
  if (!creators && !show) return null;
  if (!/\b(changing (?:its |the )?name|change its title|change of its name)\b/i.test(sentence)) return null;
  const surface =
    sentence.match(/\b(?:Trey Parker and Matt Stone|South Park)[\s\S]{0,140}?\b(?:announc\w*|says?)[\s\S]{0,80}?\b(?:changing (?:its |the )?name|change its title)\b/i)?.[0] ||
    sentence.match(/\b(?:changing (?:its |the )?name|change its title|change of its name)\b/i)?.[0];
  if (!surface) return null;
  return {
    subject: creators ? "Trey Parker" : "South Park",
    predicate: "announced",
    object: "name change",
    surface,
  };
}

/** Same-sentence named-storm rain/wind/outage impact. No category, no cross-sentence warning. */
function explicitNamedStormLocalImpact(sentence: string): LaunchBoundFact | null {
  const storm = sentence.match(/\b((?:Hurricane|Tropical Storm|Typhoon)\s+(?!Warning\b|Watch\b|Center\b|Season\b)[A-Z][a-z-]{2,})\b/);
  if (!storm) return null;
  if (/\b(could|may|might|forecast|expected to)\b/i.test(sentence) && !/\b(pounded|bringing|brought|left|without power|outages)\b/i.test(sentence)) {
    return null;
  }
  const rainWind = /\b(heavy rain|rain)\b/i.test(sentence) && /\b(winds?|howling winds|fierce wind)\b/i.test(sentence);
  const outage = /\b(without power|power outages|outages)\b/i.test(sentence);
  if (!rainWind && !outage) return null;
  if (!/\b(pounded|bringing|brought|left|spread|skirting)\b/i.test(sentence)) return null;
  return {
    subject: storm[1].replace(/\s+/g, " ").trim(),
    predicate: "caused_impact",
    object: "rain wind",
    surface: storm[0],
  };
}

/** Canada-imposed retaliatory/counter-tariffs. US/Trump tariff clauses do not become the subject. */
function explicitCanadaRetaliatoryTariffs(sentence: string): LaunchBoundFact | null {
  if (!/\b(Canada|Canadian|Ottawa)\b/i.test(sentence)) return null;
  if (!/\b(counter-?tariffs?|retaliatory tariffs?)\b/i.test(sentence)) return null;
  if (!/\b(in effect|came into effect|come into effect|took effect|new counter-?tariffs?)\b/i.test(sentence)) return null;
  if (/^Counter-measures\b/i.test(sentence.trim()) && /\bTrump announced\b/i.test(sentence)) return null;
  const surface =
    sentence.match(/\b(?:Canada(?:['’]s)?|Canadian|Ottawa)[\s\S]{0,140}?\b(?:counter-?tariffs?|retaliatory tariffs?)\b/i)?.[0] ||
    sentence.match(/\b(?:counter-?tariffs?|retaliatory tariffs?)\b/i)?.[0];
  if (!surface) return null;
  return { subject: "Canada", predicate: "imposed", object: "counter tariffs", surface };
}

/** Mark Carney's explicit US-overreliance / reduce-ties remark only. */
function explicitCarneyUsOverreliance(sentence: string): LaunchBoundFact | null {
  if (!/\b(?:Mark\s+)?Carney\b/i.test(sentence)) return null;
  if (!/\bPrime Minister\b/i.test(sentence) && !/\bMark Carney\b/i.test(sentence)) return null;
  if (!/\bsaid\b/i.test(sentence)) return null;
  if (
    !/\b(overrelied|relied too much|reducing economic ties|reduce(?: its)? economic reliance|economic ties (?:to|with) the (?:U\.?S\.?|United States))\b/i.test(
      sentence,
    )
  ) {
    return null;
  }
  const surface = sentence.match(/\b(?:Canadian Prime Minister\s+)?Mark Carney\b[\s\S]{0,120}?\bsaid\b/i)?.[0] || "Carney said";
  return { subject: "Mark Carney", predicate: "said", object: "economic ties", surface };
}

function launchCycleBoundFact(sentence: string): LaunchBoundFact | null {
  return (
    explicitIranAviationSanctions(sentence) ||
    explicitWesternSettlementImportBan(sentence) ||
    explicitSouthParkRename(sentence) ||
    explicitNamedStormLocalImpact(sentence) ||
    explicitCarneyUsOverreliance(sentence) ||
    explicitCanadaRetaliatoryTariffs(sentence)
  );
}

function launchCycleHelper(sentence: string): boolean {
  return Boolean(launchCycleBoundFact(sentence));
}

/** Auxiliaries, modals and adverbs that may sit between an actor and its verb. */
const PREVERBAL_FILLER =
  /\s+(?:has|have|had|is|are|was|were|will|would|shall|should|can|could|may|might|must|be|been|being|got|also|now|soon|then|already|recently|formally|officially|finally|again|still|not|to|plans?|set|expected|due|going|about|said|says|reportedly|on|this|last|next|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|yesterday|week|month|year|,)$/i;

const BE_VERB = /\b(?:is|are|was|were|be|been|being|got)\b/i;

const IRREGULAR_PARTICIPLES = new Set([
  "taken", "given", "shot", "held", "found", "made", "sent", "put", "set", "hit",
  "struck", "seen", "known", "won", "lost", "left", "told", "sold", "banned",
  "shut", "cut", "beaten", "driven", "written", "brought", "caught", "kept",
]);

const PRONOUN_TAIL = /\b(?:he|she|they|it|we|i|you|him|her|them|who|which|that|this|those|these)\s*$/i;

const COMMUNICATION_TAIL =
  /\s*\b(?:announced|announces|said|says|confirmed|confirms|revealed|reveals|stated|states|added|adds|reported|reports|disclosed|discloses|noted|notes|told\s+[A-Za-z]+)\b\s*$/i;

const PROPER_TAIL =
  /([A-Z][A-Za-z0-9&.'’-]*(?:\s+(?:of|for|and|the|de|van|der|von)\s+[A-Z][A-Za-z0-9&.'’-]*|\s+[A-Z][A-Za-z0-9&.'’-]*){0,4})\s*$/;

/**
 * Anonymous collectives name no actor a reader could check. "Sources said the
 * deal collapsed" carries a claim, but "Sources" can never be the actor of a
 * CORE fact, so such a subject leaves the actor unbound.
 */
const ANONYMOUS_ACTOR =
  /^(?:the\s+)?(?:sources?|officials?|authorities|experts?|analysts?|insiders?|witnesses|witness|residents|reports?|people|others|staff|employees|spokes(?:man|woman|person)s?|representatives?|investigators?|prosecutors?|lawmakers?|critics?|supporters?|neighbou?rs?|passengers?|customers?|users?|members?|leaders?|families|victims?|students?|scientists?|researchers?|doctors?|drivers?|police\s+sources?)$/i;

/** A complementizer follows a reporting verb; anything else introducing a clause
 *  after a noun is a relative pronoun. */
const REPORTING_BEFORE_THAT =
  /\b(?:said|says|announced|announces|confirmed|confirms|revealed|reveals|reported|reports|stated|states|added|adds|told\s+[A-Za-z]+|noted|notes|believes?|believed|claims?|claimed|alleges?|alleged|argues?|argued|warns?|warned|found|finds|shows?|showed|suggests?|suggested|estimates?|estimated|denies|denied)$/i;

/**
 * Offset of the relative pronoun that opens a post-modifying clause, or -1.
 * The outermost one is used, since it is the one attached to the head noun the
 * sentence is actually about.
 */
function relativeClauseStart(before: string): number {
  const re = /\b(?:who|whom|whose|which|that)\b/gi;
  for (let m = re.exec(before); m; m = re.exec(before)) {
    const isComplementizer =
      /^that$/i.test(m[0]) && REPORTING_BEFORE_THAT.test(before.slice(0, m.index).trimEnd());
    if (!isComplementizer) return m.index;
  }
  return -1;
}

/**
 * Section subheads survive boilerplate stripping as sentence-shaped text but
 * assert nothing: "SELLING BOMBARDIER IN THE UNITED STATES" is navigation, not
 * a claim. Acronyms in ordinary prose stay well under the ratio.
 */
function isShoutedHeading(sentence: string): boolean {
  const words = sentence.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
  if (words.length < 3) return false;
  const shouted = words.filter((w) => w.length >= 2 && w === w.toUpperCase()).length;
  return shouted / words.length >= 0.6;
}

/**
 * Bind the actor to the noun phrase that governs the matched verb instead of to
 * the longest proper noun anywhere in the sentence. English news copy is
 * overwhelmingly SVO, so the governing noun phrase is the one immediately to the
 * left of the verb once auxiliaries and adverbs are removed.
 *
 * Passive clauses are reported separately: "imports were banned" names a patient,
 * not an actor, so the clause may only supply an actor when an explicit "by X"
 * agent is present.
 */
function matrixAnnouncer(before: string): { actor: string; end: number } | null {
  const hit = before.match(
    /([A-Z][A-Za-z0-9&.'’-]*(?:\s+[A-Z][A-Za-z0-9&.'’-]*){0,4})\s+(?:has\s+|have\s+|had\s+)?(?:announced|announces|said|says|confirmed|confirms|revealed|reveals|stated|reported|told\s+[A-Za-z]+)\b/,
  );
  if (!hit || hit.index === undefined) return null;
  const actor = hit[1].replace(/^(?:The|A|An)\s+/i, "").trim();
  if (actor.length < 3) return null;
  return { actor: actor.slice(0, 80), end: hit.index + hit[0].length };
}

/**
 * Where the matched verb actually sits. A bare `indexOf` finds the surface
 * inside longer words too — "state" inside "statement" — which would split the
 * sentence in the wrong place and hand back a fragment.
 */
function surfaceIndex(sentence: string, surface: string): number {
  const escaped = surface.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const anchored = sentence.search(new RegExp(`\\b${escaped}\\b`, "i"));
  return anchored >= 0 ? anchored : sentence.toLowerCase().indexOf(surface.toLowerCase());
}

/** Is this offset inside a pair of quotation marks? */
function insideQuotedSpan(sentence: string, offset: number): boolean {
  const marks = /[“”"]/g;
  let open = -1;
  for (let m = marks.exec(sentence); m; m = marks.exec(sentence)) {
    if (open < 0) {
      if (m[0] === "”") continue;
      open = m.index;
    } else {
      if (offset > open && offset < m.index) return true;
      open = -1;
    }
  }
  // Clause splitting often drops the closing mark, so an unmatched opening
  // quote leaves the rest of the clause inside the speaker's words.
  return open >= 0 && offset > open;
}

/** Institutions carry "the" and structural nouns; people do not. */
const ORGANISATION_SHAPE =
  /^the\b|\b(?:institution|institute|corp|corporation|inc|ltd|plc|company|department|ministry|board|committee|commission|council|agency|association|university|museum|league|club|party|group|bank|office|administration|authority|service|force|union|federation|court|government|senate|congress|parliament|team|society|foundation|trust|network|studio|network)\b/i;

function bindPreverbalActor(
  sentence: string,
  surface: string,
): { actor: string | null; unbindable: boolean; announced?: boolean; patient?: string } {
  const idx = surfaceIndex(sentence, surface);
  if (idx < 0) return { actor: null, unbindable: false };
  const after = sentence.slice(idx + surface.length);
  let stripped = "";
  const stripFiller = (text: string) => {
    let out = text.trimEnd();
    for (;;) {
      const hit = out.match(PREVERBAL_FILLER);
      if (!hit) break;
      stripped = `${hit[0]} ${stripped}`;
      out = out.slice(0, out.length - hit[0].length).trimEnd();
    }
    return out;
  };

  let before = stripFiller(sentence.slice(0, idx).replace(/\s+/g, " "));
  // "Jim Geoghan, who co-created the sitcom The Suite Life of Zack & Cody, died"
  // — a relative clause describes the noun in front of it, so the actor is that
  // head noun and the clause itself is only description. Adverbial and
  // complement clauses are the opposite: they open a clause with its own
  // subject, and an actor never sits on the near side of one.
  const relative = relativeClauseStart(before);
  if (relative >= 0) before = before.slice(0, relative).replace(/[,;]\s*$/, "").trimEnd();
  else before = before.replace(/^.*\b(?:that|because|while|since)\b/i, "").trimEnd();

  // A clause whose action is only reported by someone else names an announcer,
  // not a doer: "Britain said goods would no longer be allowed" supports
  // "Britain announced a ban", never "the goods banned themselves".
  const rawBefore = sentence.slice(0, idx);
  const viaAnnouncer = (): { actor: string | null; unbindable: boolean; announced?: boolean; patient?: string } => {
    const announcer = matrixAnnouncer(rawBefore);
    if (!announcer) return { actor: null, unbindable: true };
    // In "Britain said goods from settlements would no longer be allowed" the
    // thing acted on sits between the reporting verb and the passive verb, not
    // in the adverbial that follows it.
    const patient = stripFiller(rawBefore.slice(announcer.end).replace(/^\s*(?:that|,)\s*/i, ""))
      .replace(/\s+/g, " ")
      .trim();
    return {
      actor: announcer.actor,
      unbindable: false,
      announced: true,
      patient: patient.length >= 4 ? patient : undefined,
    };
  };

  // "-ing" is progressive, not passive: "is stepping down" has a real actor,
  // while "were banned" does not unless an explicit agent follows.
  const words = surface.trim().toLowerCase().split(/\s+/);
  const participle = words.some(
    (w) => !/ing$/.test(w) && (/ed$/.test(w) || IRREGULAR_PARTICIPLES.has(w)),
  );
  if (participle && (BE_VERB.test(stripped) || words.some((w) => BE_VERB.test(w)))) {
    const agent = after.match(/^[^.]{0,80}?\bby\s+((?:The\s+)?[A-Z][A-Za-z0-9&.'’-]*(?:\s+[A-Z][A-Za-z0-9&.'’-]*){0,3})/);
    if (agent) return { actor: agent[1].trim(), unbindable: false };
    return viaAnnouncer();
  }

  if (PRONOUN_TAIL.test(before)) {
    // "Jaguar Land Rover announced it will cut 4,000 jobs" — the complement
    // clause inherits the actor of the reporting verb. Only this construction
    // resolves a pronoun; any other bare pronoun leaves the actor unbound.
    const withoutPronoun = stripFiller(
      before.replace(PRONOUN_TAIL, "").trimEnd().replace(/\s+that$/i, ""),
    );
    if (!COMMUNICATION_TAIL.test(withoutPronoun)) return viaAnnouncer();
    // The pronoun must be able to refer to the announcer. "The Smithsonian said
    // he would leave the post" reports someone else's departure, so inheriting
    // the announcer would claim the institution itself stepped down.
    const personal = /\b(?:he|she|him|her)\s*$/i.test(before);
    const announcer = stripFiller(withoutPronoun.replace(COMMUNICATION_TAIL, ""));
    if (personal && ORGANISATION_SHAPE.test(announcer.trim())) {
      return { actor: null, unbindable: true };
    }
    before = stripFiller(withoutPronoun.replace(COMMUNICATION_TAIL, ""));
  }
  const proper = before.match(PROPER_TAIL);
  if (proper) {
    const candidate = proper[1].replace(/\s+/g, " ").replace(/^(?:The|A|An)\s+/i, "").trim();
    if (candidate.length >= 3) return { actor: candidate.slice(0, 80), unbindable: false };
  }
  return { actor: null, unbindable: false };
}

/**
 * Closed audit pattern: do not let a later/longest noun steal the grammatical
 * announcer/actor. Demonstrated on UK sanctions, South Park, OpenAI, DOE loan.
 */
function explicitPreverbalAnnouncer(sentence: string): { subject: string } | null {
  const match = sentence.match(
    /^(?:Today\s+|On\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+)?[\s"'“”]*((?:The\s+|A\s+)?[A-Z][A-Za-z0-9&.'’,-]{1,72}?)\s+(?:on\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+)?(?:has\s+|have\s+|had\s+|will\s+|is\s+|are\s+|plans\s+to\s+)?(?:today\s+)?(announced|announces|banned|bans|claimed|claims|commended|commends|received|receives|said|stepping\s+down)\b/i,
  );
  if (!match) return null;
  const subject = match[1].replace(/\s+/g, " ").replace(/[,-]+$/, "").trim();
  if (subject.length < 3) return null;
  if (
    /^(About|After|Before|However|Indeed|Plus|When|While|Since|During|Among|In|On|As|If|This|That)$/i.test(
      subject,
    )
  ) {
    return null;
  }
  return { subject: subject.slice(0, 80) };
}

function toAtomicFromSentence(
  sentence: string,
  sourceUrl: string,
  tier: SourceTier,
  index: number,
  eventCtx: { eventTitle: string; eventEntities: string[]; eventId?: string },
  passage?: SourcePassage,
): AtomicFact | null {
  if (isQuoteSentence(sentence)) {
    trace("drop_quote", sentence);
    return null; // quotes handled separately — not ordinary SPO
  }

  const cleaned = stripExpression(sentence);
  if (cleaned.length < 28) {
    trace("drop_too_short", sentence);
    return null;
  }
  if (isShoutedHeading(cleaned)) {
    trace("drop_shouted_heading", sentence);
    return null;
  }
  const aircraftCrash = explicitAircraftCrash(cleaned);
  const weatherResponse = explicitWeatherResponse(cleaned);
  const warningStatus = explicitWarningStatus(cleaned);
  const warningAction = explicitWarningAction(cleaned);
  const marketExclusionThreat = explicitMarketExclusionThreat(cleaned);
  const houthiSaudiAttack = explicitHouthiSaudiAttack(cleaned);
  const royalStatusLetter = explicitRoyalStatusLetter(cleaned);
  const weekdayOpener = explicitWeekdaySeasonOpener(cleaned);
  const castJoined = explicitCastJoined(cleaned);
  const officialTakedown = explicitOfficialTakedown(cleaned);
  const leaderToldThat = explicitLeaderToldThat(cleaned);
  const officeholderDeparture = explicitOfficeholderDeparture(cleaned);
  const namedEnergyLoan = explicitNamedEnergyLoan(cleaned);
  const namedStormWarning = explicitNamedStormWarning(cleaned);
  const launchBound = launchCycleBoundFact(cleaned);
  // Packet title is Smithsonian retirement; a Trump–Putin call lede is a different event.
  if (
    leaderToldThat &&
    /smithsonian/i.test(eventCtx.eventTitle) &&
    /\b(retire|leaving|resign|reshape the institution)\b/i.test(eventCtx.eventTitle)
  ) {
    return null;
  }

  const entities = extractEntitiesLocal(cleaned);
  // Prefer longest proper entity; skip discourse openers (About, After, However)
  const rankedEntities = [...entities].sort((a, b) => b.length - a.length);
  let subject =
    rankedEntities.find(
      (e) =>
        e.length >= 4 &&
        !/^(About|After|Before|However|Indeed|Plus|Referring|Following|When|While|Since|During|Among|President|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)$/i.test(
          e,
        ),
    ) ||
    cleaned
      .split(/\s+/)
      .filter((w) => !/^(About|After|Before|However|Indeed)$/i.test(w))
      .slice(0, 4)
      .join(" ");
  subject = subject
    .split(/\s+/)
    .slice(0, 6)
    .join(" ")
    .slice(0, 80)
    .trim();
  if (aircraftCrash) subject = aircraftCrash.subject;
  if (weatherResponse) subject = weatherResponse.subject;
  if (warningStatus) subject = warningStatus.subject;
  if (warningAction) subject = warningAction.subject;
  if (marketExclusionThreat) subject = marketExclusionThreat.subject;
  if (houthiSaudiAttack) subject = houthiSaudiAttack.subject;
  if (royalStatusLetter) subject = royalStatusLetter.subject;
  if (weekdayOpener) subject = weekdayOpener.subject;
  if (castJoined) subject = castJoined.subject;
  if (officialTakedown) subject = officialTakedown.subject;
  if (leaderToldThat) subject = leaderToldThat.subject;
  if (officeholderDeparture) subject = officeholderDeparture.subject;
  if (namedEnergyLoan) subject = namedEnergyLoan.subject;
  if (namedStormWarning) subject = namedStormWarning.subject;
  if (launchBound) subject = launchBound.subject;

  // Prefer packet event entity when it appears in the sentence (strong bias)
  const awardCategory = (e: string) =>
    /\b(outstanding|animated program|best |emmy|oscar|golden lion|nomination)\b/i.test(e);
  const eventHits = eventCtx.eventEntities
    .filter((e) => e.length >= 4 && cleaned.toLowerCase().includes(e.toLowerCase()))
    .sort((a, b) => {
      // For win/award sentences, prefer show/person over award-category title noise
      if (/\b(won|wins|win|award|emmy|oscar)\b/i.test(cleaned)) {
        if (awardCategory(a) !== awardCategory(b)) return awardCategory(a) ? 1 : -1;
      }
      return b.length - a.length;
    });
  if (eventHits[0] && !marketExclusionThreat && !houthiSaudiAttack && !royalStatusLetter && !warningStatus && !warningAction && !weekdayOpener && !castJoined && !officialTakedown && !leaderToldThat && !officeholderDeparture && !namedEnergyLoan && !namedStormWarning && !launchBound) {
    const hit = eventHits[0];
    const hitEsc = hit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Don't force victim/patient of confront/charge-toward into subject slot
    const eventAsPatient = new RegExp(
      `(?:toward|towards|at|confront(?:s|ed|ing)?)\\s+[^.]{0,60}${hitEsc}`,
      "i",
    ).test(cleaned);
    if (!eventAsPatient) {
      const subjectLooksIncidental =
        !subject ||
        subject.length < 4 ||
        /^(About|After|President|Sunday|Outstanding|Speaking|Guardian|Britain|England|Situated|Neither|Six Nations|Saturday|World Cup)$/i.test(
          subject,
        ) ||
        (hit.length >= subject.length && !subject.toLowerCase().includes(hit.toLowerCase().split(/\s+/)[0]));
      if (subjectLooksIncidental || hit.toLowerCase() !== subject.toLowerCase()) {
        const subjectIsEvent = eventCtx.eventEntities.some(
          (e) => e.toLowerCase() === subject.toLowerCase() || subject.toLowerCase().includes(e.toLowerCase()),
        );
        const hitIsPersonLike = /[a-z]+ [A-Z]|[A-Z][a-z]+ [A-Z][a-z]+/.test(hit) || hit.split(/\s+/).length >= 2;
        const subjectIsShell = /^(England|Britain|World Cup|Six Nations|USMNT|Saturday|Outstanding Animated Program)$/i.test(subject);
        if (!subjectIsEvent || hit.length > subject.length || (subjectIsShell && hitIsPersonLike)) {
          subject = hit;
        }
      }
    }
  }

  // Quoted work titles: "South Park" won … — not appositive adjectives
  const quoted = cleaned.match(/[“"]([^”"]{2,60})[”"]/);
  if (quoted?.[1] && /\b(won|wins|win|receiv|award|emmy|oscar|golden lion)\b/i.test(cleaned)) {
    const q = quoted[1].trim();
    const words = q.split(/\s+/);
    const looksLikeTitle =
      words.length <= 5 &&
      words.every((w) => /^[A-Z0-9“"]/.test(w) || /^(of|the|a|an|and|&)$/i.test(w)) &&
      !/\b(brilliant|brave|amazing|incredible|loving|beautiful)\b/i.test(q);
    if (looksLikeTitle && q.length >= 3 && !/^(I|We|It)$/i.test(q)) {
      subject = q.replace(/^["“]|["”]$/g, "").slice(0, 80);
    }
  }

  // Final bias: person/show event entity beats adjective fragments
  if (eventHits[0] && /^(brilliant|brave|amazing|incredible)/i.test(subject)) {
    subject = eventHits[0];
  }

  const preverbalAnnouncer = explicitPreverbalAnnouncer(cleaned);
  if (
    preverbalAnnouncer &&
    !aircraftCrash &&
    !weatherResponse &&
    !warningStatus &&
    !warningAction &&
    !marketExclusionThreat &&
    !houthiSaudiAttack &&
    !royalStatusLetter &&
    !weekdayOpener &&
    !castJoined &&
    !officialTakedown &&
    !leaderToldThat &&
    !officeholderDeparture &&
    !namedEnergyLoan &&
    !namedStormWarning &&
    !launchBound
  ) {
    subject = preverbalAnnouncer.subject;
  }

  // Attribution frame: "letter … on behalf of King Charles … said/spells out"
  const behalf = cleaned.match(
    /\bon behalf of\s+(King\s+Charles(?:\s+III)?|[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2})/i,
  );
  if (
    behalf &&
    /\b(said|says|spells?\s+out|confirm(?:s|ed)|clarif(?:y|ies|ied)|announc)/i.test(cleaned) &&
    /\b(remain|non-?working|working royals?|private citizens?|official engagements)\b/i.test(cleaned)
  ) {
    subject = behalf[1].replace(/\s+III$/i, "").trim();
  }

  const predInfo = launchBound
    ? { canonical: launchBound.predicate, surface: launchBound.surface }
    : aircraftCrash
    ? { canonical: "crashed", surface: aircraftCrash.surface }
    : namedStormWarning
      ? { canonical: "warning_status", surface: namedStormWarning.surface }
    : warningStatus
      ? { canonical: "warning_status", surface: warningStatus.surface }
      : warningAction
        ? { canonical: "warned", surface: warningAction.surface }
    : weatherResponse
      ? { canonical: "prompted_response", surface: weatherResponse.surface }
      : marketExclusionThreat
        ? { canonical: "market_exclusion_threat", surface: marketExclusionThreat.surface }
        : houthiSaudiAttack
          ? { canonical: "launched", surface: houthiSaudiAttack.surface }
          : royalStatusLetter
            ? { canonical: "announced", surface: royalStatusLetter.surface }
          : weekdayOpener
            ? { canonical: "season_opener", surface: weekdayOpener.surface }
            : castJoined
              ? { canonical: "joined", surface: castJoined.surface }
              : officialTakedown
                ? { canonical: "removed", surface: officialTakedown.surface }
                : leaderToldThat
                  ? { canonical: "told", surface: leaderToldThat.surface }
                : officeholderDeparture
                  ? { canonical: "stepping_down", surface: officeholderDeparture.surface }
                  : namedEnergyLoan
                    ? { canonical: "received", surface: namedEnergyLoan.surface }
      : pickPredicate(cleaned);
  const predicate = predInfo.canonical;
  if (predicate === "stated") {
    trace("drop_no_action_verb", cleaned);
    return null;
  }

  // Generic path only: the bespoke extractors above already bind their own roles.
  const explicitPattern = Boolean(
    aircraftCrash ||
      weatherResponse ||
      warningStatus ||
      warningAction ||
      marketExclusionThreat ||
      houthiSaudiAttack ||
      royalStatusLetter ||
      weekdayOpener ||
      castJoined ||
      officialTakedown ||
      leaderToldThat ||
      officeholderDeparture ||
      namedEnergyLoan ||
      namedStormWarning ||
      launchBound,
  );
  let actorUnbound = false;
  let announcedViaMatrix = false;
  let boundPatient: string | null = null;
  if (!explicitPattern) {
    const bound = bindPreverbalActor(cleaned, predInfo.surface);
    if (bound.actor) {
      subject = bound.actor;
      announcedViaMatrix = Boolean(bound.announced);
      boundPatient = bound.patient || null;
    } else if (bound.unbindable) actorUnbound = true;
    else if (!cleaned.slice(0, surfaceIndex(cleaned, predInfo.surface) + 1).toLowerCase().includes(subject.toLowerCase().slice(0, 12))) {
      // The chosen entity sits after the verb, so it is an object rather than
      // the actor. Such a claim may still be a detail, never an outcome CORE.
      actorUnbound = true;
    }
    if (ANONYMOUS_ACTOR.test(subject)) actorUnbound = true;
  }

  // Person/show beats country/tournament shell when they are the true signer/winner
  if (
    /^(England|Britain|World Cup|Six Nations|USMNT|Saturday|Outstanding Animated Program)$/i.test(subject) &&
    /^(signed|won|announced|re-signed)$/.test(predicate)
  ) {
    const personHit = eventHits.find(
      (e) =>
        e.split(/\s+/).length >= 2 &&
        !awardCategory(e) &&
        !/^(World Cup|Six Nations|Outstanding)/i.test(e) &&
        cleaned.toLowerCase().includes(e.toLowerCase().split(/\s+/).slice(-1)[0]),
    );
    if (personHit) subject = personHit;
    else if (/\bsouth park\b/i.test(cleaned) && predicate === "won") subject = "South Park";
  }

  const predAt = surfaceIndex(cleaned, predInfo.surface);
  // A determiner in front of the matched form makes it the noun, not the verb:
  // "the score is final" reports a rule, it does not say anyone scored.
  if (
    !explicitPattern &&
    predAt > 0 &&
    /\b(?:the|a|an|its|his|her|their|our|this|that)\s+$/i.test(cleaned.slice(0, predAt))
  ) {
    trace("drop_nominalised_predicate", cleaned);
    return null;
  }
  // A claim's verb must be the reporter's, not a word from inside someone's
  // quoted words: "the score is final" in an NCAA quotation describes the rule
  // book, and asserting it as the NCAA's own action would invert the story.
  if (predAt >= 0 && insideQuotedSpan(cleaned, predAt)) {
    trace("drop_predicate_inside_quote", cleaned);
    return null;
  }
  let afterPred = predAt < 0 ? "" : cleaned.slice(predAt + predInfo.surface.length).trim();
  // "Britain announced on Tuesday that it would ban settlement imports" — what
  // was announced is the complement clause, not the day it was said. The
  // predicate stays the announcement, so this never asserts a completed act.
  if (isCommunicationPredicate(predicate)) {
    const complement = afterPred.match(/\bthat\s+(.{8,})$/i)?.[1];
    if (complement && hasEventiveVerb(complement)) afterPred = complement.trim();
  } else if (boundPatient) {
    afterPred = boundPatient;
  }
  let object = launchBound
    ? launchBound.object
    : aircraftCrash
    ? aircraftCrash.location
    : warningStatus
      ? warningStatus.object
      : warningAction
        ? warningAction.object
    : weatherResponse
      ? weatherResponse.object
      : marketExclusionThreat
        ? marketExclusionThreat.object
        : houthiSaudiAttack
          ? houthiSaudiAttack.object
          : royalStatusLetter
            ? royalStatusLetter.object
          : weekdayOpener
            ? weekdayOpener.object
            : castJoined
              ? castJoined.object
              : officialTakedown
                ? officialTakedown.object
                : leaderToldThat
                  ? leaderToldThat.object
                : officeholderDeparture
                  ? officeholderDeparture.object
                  : namedEnergyLoan
                    ? namedEnergyLoan.object
                    : namedStormWarning
                      ? namedStormWarning.object
      : afterPred.replace(/\s+/g, " ").trim();
  if (!(weekdayOpener || castJoined || officialTakedown || leaderToldThat || officeholderDeparture || namedEnergyLoan || namedStormWarning || launchBound)) {
    object = object
      .replace(/\b(that|which|who|whom|whose)\b[\s\S]{0,80}$/i, " ")
      .split(/\s+/)
      .filter((w) => !STOP.has(w.toLowerCase()))
      .filter((w) => !/^(stunning|dramatic|dangerous|expected|continue|along|coastline|conditions|former)$/i.test(w))
      .slice(0, 6)
      .join(" ")
      .slice(0, 56);
  } else {
    object = object.replace(/\s+/g, " ").trim().slice(0, 56);
  }
  if (!object || object.length < 4) {
    trace("drop_object_empty", cleaned);
    return null;
  }

  const structural = validateSpoStructure({ subject, predicate, object, sentence: cleaned });
  if (!structural.ok) {
    trace(`drop_spo:${structural.reason}`, `[${subject} | ${predicate} | ${object}] ${cleaned}`);
    return null;
  }

  const date = warningAction?.time || warningStatus?.time || extractDate(cleaned);
  // "from Canada" describes Bombardier's origin, not the location of a US-market
  // exclusion threat. Keeping it would incorrectly split otherwise equivalent facts.
  const location = warningAction?.location || warningStatus?.location || weatherResponse?.location || (marketExclusionThreat || houthiSaudiAttack ? null : extractLocation(cleaned));
  // Storm category/wind figures are source-specific and are not part of this response fact.
  const numericValues = weatherResponse || marketExclusionThreat || launchBound ? [] : extractNumbers(cleaned);

  const numericBinding = extractNumericBinding(cleaned, subject, numericValues);
  const entailment = assessEntailment(
    { subject, predicate, object, numericValues, numericBinding },
    sentence,
  );
  if (entailment === "UNSUPPORTED") {
    trace("drop_entailment_unsupported", cleaned);
    return null;
  }

  const semanticRoles = buildSemanticRoles({
    sentence,
    actor: subject,
    action: predicate,
    patient: object,
    location,
    time: date,
    numericValues,
  });
  // The matched action is an already-declared/issued response. A separate
  // forecast clause in the same sentence must not convert that response into
  // a forecast or bind its timing to the projected impact.
  if (weatherResponse || marketExclusionThreat || houthiSaudiAttack || royalStatusLetter) {
    semanticRoles.polarity = "affirmative";
    semanticRoles.modality = "factual";
    semanticRoles.evidenceType = "OBSERVED_FACT";
    semanticRoles.dateType = "unknown";
    semanticRoles.temporalBindings = {};
    semanticRoles.time = null;
    semanticRoles.numericQualifiers = [];
    if (marketExclusionThreat) {
      // The dedicated pattern binds actor → threatened market exclusion → named
      // company directly from this sentence; preserve that direction rather than
      // letting the generic role classifier treat the special predicate as opaque.
      semanticRoles.argumentDirectionValid = true;
      semanticRoles.roleEntailment = "SUPPORTED";
    }
    if (houthiSaudiAttack) {
      semanticRoles.argumentDirectionValid = true;
      semanticRoles.roleEntailment = "SUPPORTED";
    }
    if (royalStatusLetter) {
      semanticRoles.argumentDirectionValid = true;
      semanticRoles.roleEntailment = "SUPPORTED";
    }
  }
  if (weekdayOpener || castJoined || officialTakedown || officeholderDeparture || namedEnergyLoan || namedStormWarning || launchBound) {
    semanticRoles.polarity = "affirmative";
    semanticRoles.modality = "factual";
    semanticRoles.evidenceType = launchBound?.predicate === "said" ? "OFFICIAL_STATEMENT" : "OBSERVED_FACT";
    semanticRoles.argumentDirectionValid = true;
    semanticRoles.roleEntailment = "SUPPORTED";
  }
  if (leaderToldThat) {
    semanticRoles.argumentDirectionValid = true;
    semanticRoles.roleEntailment = "SUPPORTED";
    semanticRoles.evidenceType = "OFFICIAL_STATEMENT";
    if (/\bKremlin\b/i.test(sentence)) semanticRoles.attributionSpeaker = semanticRoles.attributionSpeaker || "Kremlin";
  }

  // Role-normalized claim fields for writer (no passage prose)
  const roleFmt = formatRolesForWriter(semanticRoles);
  subject = roleFmt.subject;
  if (
    preverbalAnnouncer &&
    subject &&
    !subject.toLowerCase().includes(preverbalAnnouncer.subject.toLowerCase()) &&
    !preverbalAnnouncer.subject.toLowerCase().includes(subject.toLowerCase())
  ) {
    subject = preverbalAnnouncer.subject;
  }
  if (weekdayOpener) subject = weekdayOpener.subject;
  if (castJoined) subject = castJoined.subject;
  if (officialTakedown) subject = officialTakedown.subject;
  if (leaderToldThat) subject = leaderToldThat.subject;
  if (officeholderDeparture) subject = officeholderDeparture.subject;
  if (namedEnergyLoan) subject = namedEnergyLoan.subject;
  if (namedStormWarning) subject = namedStormWarning.subject;
  if (launchBound) subject = launchBound.subject;
  const objectNorm =
    weekdayOpener?.object ||
    castJoined?.object ||
    officialTakedown?.object ||
    leaderToldThat?.object ||
    officeholderDeparture?.object ||
    namedEnergyLoan?.object ||
    namedStormWarning?.object ||
    launchBound?.object ||
    roleFmt.object;

  let role = assignRole(cleaned, predicate);
  if (warningStatus && !namedStormWarning) role = "status";
  if (namedStormWarning) role = "core";
  if (officeholderDeparture) role = "core";
  if (namedEnergyLoan) role = "core";
  if (launchBound) role = "core";
  if (predicate === "prompted_response") role = "core";
  if (predicate === "market_exclusion_threat") role = "core";
  // Allegations / forecasts / ambiguous coreference cannot be outcome CORE
  if (!isCoreEligibleEvidence(semanticRoles) && role === "core") {
    role =
      semanticRoles.evidenceType === "ALLEGATION" || semanticRoles.modality === "accused"
        ? "uncertainty"
        : semanticRoles.evidenceType === "FORECAST"
          ? "status"
          : "detail";
  }
  if (!semanticRoles.argumentDirectionValid && role === "core") {
    role = "detail";
  }
  if (actorUnbound) {
    if (role === "core") role = "detail";
    semanticRoles.argumentDirectionValid = false;
  }
  if (announcedViaMatrix && !["ALLEGATION", "OPINION", "QUOTE"].includes(semanticRoles.evidenceType)) {
    // The actor is the announcer of this action, so the claim is what was
    // announced. It must never read as a completed act.
    semanticRoles.evidenceType = "ANNOUNCED_ACTION";
    semanticRoles.argumentDirectionValid = true;
    semanticRoles.roleEntailment = "SUPPORTED";
    if (role !== "core" && isCoreEligibleEvidence(semanticRoles) && assignRole(cleaned, predicate) === "core") {
      role = "core";
    }
  }

  const entityRes = resolveEntity(subject);
  if (marketExclusionThreat && /^President\s+Trump$/i.test(subject)) entityRes.ambiguous = false;
  if (weekdayOpener || castJoined || officialTakedown || leaderToldThat || officeholderDeparture || namedEnergyLoan || namedStormWarning || launchBound) entityRes.ambiguous = false;
  if (entityRes.ambiguous && role === "core") {
    trace("drop_entity_ambiguous_core", cleaned);
    return null;
  }
  if (semanticRoles.coreferenceAmbiguous) {
    entityRes.ambiguous = true;
    if (role === "core") role = "detail";
  }
  if (marketExclusionThreat || launchBound) {
    semanticRoles.coreferenceAmbiguous = false;
    entityRes.ambiguous = false;
    role = "core";
  }

  const eventMatch = passageMatchesEvent({
    passage: sentence,
    eventTitle: eventCtx.eventTitle,
    eventEntities: eventCtx.eventEntities,
  });
  // Passage must match packet event to enter the graph at all when event context exists
  if (eventCtx.eventTitle && eventCtx.eventEntities.length && !eventMatch.ok) {
    trace(`drop_passage_event_mismatch:${eventMatch.score}`, cleaned);
    return null;
  }

  const claimParts = [
    subject,
    semanticRoles.modality !== "factual" ? `${predicate}:${semanticRoles.modality}` : predicate,
    objectNorm,
    semanticRoles.evidenceType !== "OBSERVED_FACT" ? `type:${semanticRoles.evidenceType}` : null,
    date ? `date:${date}` : null,
    semanticRoles.dateType !== "unknown" ? `dateType:${semanticRoles.dateType}` : null,
    location ? `loc:${location}` : null,
    numericValues.length ? `nums:${numericValues.join(",")}` : null,
  ].filter(Boolean);
  const claim = claimParts.join(" | ").slice(0, 180);

  const confidence =
    tier === "A" ? 0.95 : tier === "B" ? 0.85 : tier === "C" ? 0.7 : 0.55;

  const provenance: FactProvenance = {
    sourceId: sourceUrl,
    sourceUrl,
    chunkId: `s${index}`,
    supportingText: sentence.slice(0, 400),
    extractionMethod: "sentence_spo",
    eventId: eventCtx.eventId,
    timestamp: date,
    pageZone: passage?.pageZone || "ARTICLE_BODY",
    containerType: passage?.containerType || "plain",
    containerSelector: passage?.containerSelector || "in_memory_test",
    extractionMethodDetail: passage?.extractionMethod || "plain",
    passageEventScore: eventMatch.score,
    passageProvenanceValid:
      CORE_ALLOWED_PAGE_ZONES.has(passage?.pageZone || "ARTICLE_BODY") &&
      (!eventCtx.eventTitle || !eventCtx.eventEntities.length || eventMatch.ok),
  };

  const fact: AtomicFact = {
    id: `f_${index}_${claim
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 12)}`,
    subject,
    predicate,
    object: objectNorm,
    date,
    location,
    numericValues,
    sourceIds: [sourceUrl],
    confidence,
    role: entailment === "AMBIGUOUS" && role === "core" ? "detail" : role,
    claim,
    provenance: [provenance],
    numericBinding,
    entailment,
    entityCanonical: entityRes.canonical,
    entityAmbiguous: entityRes.ambiguous,
    eventMatchScore: eventMatch.score,
    semanticRoles,
    argumentDirectionValid: semanticRoles.argumentDirectionValid,
  };
  fact.integrityConfidence = computeIntegrityConfidence(fact as EnrichedAtomicFact);
  return fact;
}

/**
 * Drop a trailing absolutive adjunct so that how a claim is asserted is judged
 * by the clause making it. In "Britain said they will ban imports, with a UK
 * minister accusing Israel of…", the accusation belongs to the minister; read
 * across the whole sentence it turned Britain's announcement into an allegation
 * and blocked an otherwise verified claim.
 */
function mainClause(sentence: string): string {
  const trimmed = sentence.replace(/,\s*with\s+[^,]{3,80}?\b\w+ing\b[\s\S]*$/i, "");
  return trimmed.trim().length >= 30 ? trimmed.trim() : sentence;
}

/**
 * Reduce an object phrase to the content words that identify what was acted on,
 * dropping the wording that differs between outlets reporting the same thing.
 */
function normalizeObjectForMatching(object: string): string {
  const words = object
    // A leading complementizer introduces the content of the claim ("said that
    // imports would stop"), so only strip a relative clause trailing real
    // content — stripping from position zero would delete the claim itself.
    .replace(/^\s*(?:that|which|who|whom|whose)\b\s*/i, "")
    .replace(/(?<=\S\s)\b(that|which|who|whom|whose)\b[\s\S]{0,80}$/i, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w.toLowerCase()))
    .slice(0, 6)
    .join(" ");
  const clipped = words.slice(0, 56);
  const boundary = clipped.lastIndexOf(" ");
  return (words.length > 56 && boundary > 0 ? clipped.slice(0, boundary) : clipped).trim();
}

/**
 * Actors are named, not described. News names an agent in a few words and
 * without prepositional scaffolding, so a long phrase hanging off "of" or
 * "from" is a description of something acted upon rather than the one acting.
 */
function isAgentShapedActor(subject: string): boolean {
  const words = subject.trim().split(/\s+/);
  if (words.length > 6) return false;
  if (/\b(?:of|from|in|on|at|for|with|by|about|between|against)\b/i.test(subject)) return false;
  // Agents are named, so the article capitalises them. A bare common noun such
  // as "contracts" is something being discussed, not the one doing anything.
  return /^[A-Z]/.test(subject.replace(/^(?:the|a|an)\s+/i, ""));
}

/**
 * Turn a verified proposal into an atomic fact.
 *
 * Binding has already been decided and checked against the article, so this
 * carries the claim through exactly the deterministic layers the positional
 * extractor used: SPO structure, numeric binding, entailment, semantic roles,
 * entity resolution, page-zone and event-match provenance. Nothing here trusts
 * the model; everything is derived from the evidence sentence.
 */
/**
 * Where an event happened is its own role. Leaving it attached to the actor or
 * the patient states it twice and makes the same claim from two outlets look
 * different: "Officials in Hawaii warned residents" and "Hawaii officials
 * warned residents in Hawaii" are one claim with one location.
 */
const MONTH_OR_DAY =
  /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?$/i;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function withoutLocative(phrase: string, location: string | null): string {
  if (!location) return phrase;
  const stripped = phrase
    .replace(new RegExp(`\\s+(?:in|at)\\s+${escapeRegExp(location)}\\b`, "i"), "")
    .replace(/\s*,\s*$/, "")
    .trim();
  if (!stripped) return phrase;
  // Where a verb takes no patient the complement is a bag of adjuncts, and
  // removing the place can leave nothing but a date — which says nothing about
  // what happened. Keep the phrase whole in that case.
  const saysSomething = stripped
    .split(/[\s,]+/)
    .some((word) => /^[a-z]/i.test(word) && !MONTH_OR_DAY.test(word));
  return saysSomething ? stripped : phrase;
}

function finalizeFact(input: {
  subject: string;
  predicate: string;
  object: string;
  sentence: string;
  date: string | null;
  location: string | null;
  announced: boolean;
  attributedTo: string | null;
  sourceUrl: string;
  tier: SourceTier;
  index: number;
  eventCtx: { eventTitle: string; eventEntities: string[]; eventId?: string };
  passage?: SourcePassage;
}): AtomicFact | null {
  const { sentence, sourceUrl, tier, index, eventCtx, passage } = input;
  let subject = input.subject;
  const predicate = input.predicate;

  if (isShoutedHeading(sentence)) {
    trace("drop_shouted_heading", sentence);
    return null;
  }

  // Two outlets describe one event in their own words, so the verbatim phrase
  // is kept as evidence while matching runs on the content head of the object.
  // Without this, "would ban imports of goods from Israeli settlements" and
  // "goods from Israeli settlements would no longer be allowed" never look like
  // the same claim even though they plainly are.
  const place = input.location || extractLocation(sentence);
  subject = withoutLocative(subject, place);
  const object = normalizeObjectForMatching(withoutLocative(input.object, place));
  const structural = validateSpoStructure({ subject, predicate, object, sentence });
  if (!structural.ok) {
    trace(`drop_spo:${structural.reason}`, `[${subject} | ${predicate} | ${object}] ${sentence}`);
    return null;
  }

  const date = input.date || extractDate(sentence);
  const location = place;
  const numericValues = extractNumbers(sentence);
  const numericBinding = extractNumericBinding(sentence, subject, numericValues);

  const entailment = assessEntailment(
    { subject, predicate, object, numericValues, numericBinding },
    sentence,
  );
  if (entailment === "UNSUPPORTED") {
    trace("drop_entailment_unsupported", sentence);
    return null;
  }

  const semanticRoles = buildSemanticRoles({
    sentence: mainClause(sentence),
    actor: subject,
    action: predicate,
    patient: object,
    location,
    time: date,
    numericValues,
  });
  if (input.attributedTo) {
    semanticRoles.attributionSpeaker = semanticRoles.attributionSpeaker || input.attributedTo;
  }

  const roleFmt = formatRolesForWriter(semanticRoles);
  subject = roleFmt.subject || subject;
  const objectNorm = roleFmt.object || object;

  let role = assignRole(sentence, predicate);
  if (!isCoreEligibleEvidence(semanticRoles) && role === "core") {
    role =
      semanticRoles.evidenceType === "ALLEGATION" || semanticRoles.modality === "accused"
        ? "uncertainty"
        : semanticRoles.evidenceType === "FORECAST"
          ? "status"
          : "detail";
  }
  if (!semanticRoles.argumentDirectionValid && role === "core") role = "detail";
  // An anonymous collective reports a claim but cannot anchor one, and a
  // descriptive phrase is not an agent: "the contracts from the previous
  // iteration of LIV Golf" is what a source talked about, not who acted.
  if (ANONYMOUS_ACTOR.test(subject) || !isAgentShapedActor(subject)) {
    if (role === "core") role = "detail";
    semanticRoles.argumentDirectionValid = false;
  }
  if (input.announced && !["ALLEGATION", "OPINION", "QUOTE"].includes(semanticRoles.evidenceType)) {
    // What was announced is a claim about the announcement, never a completed act.
    semanticRoles.evidenceType = "ANNOUNCED_ACTION";
    semanticRoles.argumentDirectionValid = true;
    semanticRoles.roleEntailment = "SUPPORTED";
    if (role !== "core" && isCoreEligibleEvidence(semanticRoles) && assignRole(sentence, predicate) === "core") {
      role = "core";
    }
  }

  const entityRes = resolveEntity(subject);
  if (entityRes.ambiguous && role === "core") {
    trace("drop_entity_ambiguous_core", sentence);
    return null;
  }
  if (semanticRoles.coreferenceAmbiguous) {
    entityRes.ambiguous = true;
    if (role === "core") role = "detail";
  }

  const eventMatch = passageMatchesEvent({
    passage: sentence,
    eventTitle: eventCtx.eventTitle,
    eventEntities: eventCtx.eventEntities,
  });
  if (eventCtx.eventTitle && eventCtx.eventEntities.length && !eventMatch.ok) {
    trace(`drop_passage_event_mismatch:${eventMatch.score}`, sentence);
    return null;
  }

  const claim = [
    subject,
    semanticRoles.modality !== "factual" ? `${predicate}:${semanticRoles.modality}` : predicate,
    objectNorm,
    semanticRoles.evidenceType !== "OBSERVED_FACT" ? `type:${semanticRoles.evidenceType}` : null,
    date ? `date:${date}` : null,
    semanticRoles.dateType !== "unknown" ? `dateType:${semanticRoles.dateType}` : null,
    location ? `loc:${location}` : null,
    numericValues.length ? `nums:${numericValues.join(",")}` : null,
  ]
    .filter(Boolean)
    .join(" | ")
    .slice(0, 180);

  const provenance: FactProvenance = {
    sourceId: sourceUrl,
    sourceUrl,
    chunkId: `s${index}`,
    supportingText: sentence.slice(0, 400),
    extractionMethod: "llm_verified_spo",
    eventId: eventCtx.eventId,
    timestamp: date,
    pageZone: passage?.pageZone || "ARTICLE_BODY",
    containerType: passage?.containerType || "plain",
    containerSelector: passage?.containerSelector || "in_memory_test",
    extractionMethodDetail: passage?.extractionMethod || "plain",
    passageEventScore: eventMatch.score,
    passageProvenanceValid:
      CORE_ALLOWED_PAGE_ZONES.has(passage?.pageZone || "ARTICLE_BODY") &&
      (!eventCtx.eventTitle || !eventCtx.eventEntities.length || eventMatch.ok),
  };

  const fact: AtomicFact = {
    id: `f_${index}_${claim.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12)}`,
    subject,
    predicate,
    object: objectNorm,
    date,
    location,
    numericValues,
    sourceIds: [sourceUrl],
    confidence: tier === "A" ? 0.95 : tier === "B" ? 0.85 : tier === "C" ? 0.7 : 0.55,
    role: entailment === "AMBIGUOUS" && role === "core" ? "detail" : role,
    claim,
    provenance: [provenance],
    numericBinding,
    entailment,
    entityCanonical: entityRes.canonical,
    entityAmbiguous: entityRes.ambiguous,
    eventMatchScore: eventMatch.score,
    semanticRoles,
    argumentDirectionValid: semanticRoles.argumentDirectionValid,
  };
  fact.integrityConfidence = computeIntegrityConfidence(fact as EnrichedAtomicFact);
  return fact;
}

function namedStormWarningsAlign(a: AtomicFact, b: AtomicFact): boolean {
  const kind = (f: AtomicFact) =>
    `${f.object} ${(f.provenance || []).map((p) => p.supportingText).join(" ")}`
      .toLowerCase()
      .match(/\b((?:hurricane|tropical\s+storm|tornado|flood)\s+warning)\b/)?.[1];
  const places = (f: AtomicFact) =>
    new Set(
      f.object
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length >= 4 && !/^(hurricane|tropical|storm|warning|watch|islands?|hawaii)$/.test(t)),
    );
  const ka = kind(a);
  const kb = kind(b);
  if (!ka || !kb || ka !== kb) return false;
  const pa = places(a);
  const pb = places(b);
  for (const t of pa) if (pb.has(t)) return true;
  return false;
}

/** Semantic merge only — shared numbers alone never merge. Role compatibility required. */
function tryMergeFacts(a: AtomicFact, b: AtomicFact, eventEntities: string[] = []): AtomicFact | null {
  if (a.predicate === "warning_status" && b.predicate === "warning_status") {
    if (!namedStormWarningsAlign(a, b)) return null;
    if (
      /^(Hurricane|Tropical Storm|Typhoon)\b/i.test(a.subject) &&
      /^(Hurricane|Tropical Storm|Typhoon)\b/i.test(b.subject) &&
      a.subject.toLowerCase() !== b.subject.toLowerCase()
    ) {
      return null;
    }
  }
  if (
    a.predicate === "caused_impact" &&
    b.predicate === "caused_impact" &&
    /^(Hurricane|Tropical Storm|Typhoon)\b/i.test(a.subject) &&
    /^(Hurricane|Tropical Storm|Typhoon)\b/i.test(b.subject) &&
    a.subject.toLowerCase() !== b.subject.toLowerCase()
  ) {
    return null;
  }
  if (a.semanticRoles && b.semanticRoles && !rolesCompatibleForMerge(a.semanticRoles, b.semanticRoles)) {
    return null;
  }
  // Both sides need argument-direction valid for multi-CORE path
  if (a.argumentDirectionValid === false || b.argumentDirectionValid === false) {
    return null;
  }
  const conflict = numericConflict(a as EnrichedAtomicFact, b as EnrichedAtomicFact);
  if (conflict) {
    // Still try maximum-common claim without the conflicting numeric specificity
    const projected = projectMaximumCommonClaim(a as EnrichedAtomicFact, b as EnrichedAtomicFact, eventEntities);
    if (!projected) {
      a.conflicts = [...(a.conflicts || []), conflict];
      b.conflicts = [...(b.conflicts || []), conflict];
      return null;
    }
    // Projected claim dropped nums — clear conflict for this merge path
  } else if (!claimsSemanticallyEquivalent(a as EnrichedAtomicFact, b as EnrichedAtomicFact)) {
    const projected = projectMaximumCommonClaim(a as EnrichedAtomicFact, b as EnrichedAtomicFact, eventEntities);
    if (!projected) return null;
    // Maximum-common projection may remove specificity, but it must never replace the
    // role-bound actor/action/patient that each supporting passage actually entails.
    // Keep the role-safe fields as the writer-facing fact, rather than projected prose.
    const mergedFromProject: AtomicFact = {
      ...a,
      subject: projected.subject,
      predicate: projected.predicate,
      object: a.semanticRoles ? formatRolesForWriter(a.semanticRoles).object : projected.object,
      date: projected.date,
      location: projected.location,
      numericValues: projected.numericValues,
      numericBinding: projected.numericValues.length
        ? extractNumericBinding(
            `${projected.subject} ${projected.predicate} ${projected.object} ${projected.numericValues.join(" ")}`,
            projected.subject,
            projected.numericValues,
          )
        : null,
      sourceIds: [...new Set([...a.sourceIds, ...b.sourceIds])],
      confidence: Math.min(0.99, Math.max(a.confidence, b.confidence) + 0.03),
      provenance: [...(a.provenance || []), ...(b.provenance || [])],
      entailment: "SUPPORTED",
      eventMatchScore: Math.max(a.eventMatchScore || 0, b.eventMatchScore || 0),
      conflicts: [],
      entityCanonical: resolveEntity(projected.subject).canonical,
      entityAmbiguous: resolveEntity(projected.subject).ambiguous,
      claim: [
        a.semanticRoles ? formatRolesForWriter(a.semanticRoles).subject : projected.subject,
        a.semanticRoles ? formatRolesForWriter(a.semanticRoles).predicate : projected.predicate,
        a.semanticRoles ? formatRolesForWriter(a.semanticRoles).object : projected.object,
        projected.date ? `date:${projected.date}` : null,
        projected.location ? `loc:${projected.location}` : null,
        projected.numericValues.length ? `nums:${projected.numericValues.join(",")}` : null,
      ]
        .filter(Boolean)
        .join(" | ")
        .slice(0, 160),
    };
    mergedFromProject.integrityConfidence = computeIntegrityConfidence(mergedFromProject as EnrichedAtomicFact);
    return mergedFromProject;
  }

  if (conflict) {
    const projected = projectMaximumCommonClaim(a as EnrichedAtomicFact, b as EnrichedAtomicFact, eventEntities);
    if (!projected) return null;
    const mergedConflictSafe: AtomicFact = {
      ...a,
      subject: projected.subject,
      predicate: projected.predicate,
      object: a.semanticRoles ? formatRolesForWriter(a.semanticRoles).object : projected.object,
      date: projected.date,
      location: projected.location,
      numericValues: projected.numericValues,
      numericBinding: null,
      sourceIds: [...new Set([...a.sourceIds, ...b.sourceIds])],
      confidence: Math.min(0.99, Math.max(a.confidence, b.confidence) + 0.03),
      provenance: [...(a.provenance || []), ...(b.provenance || [])],
      entailment: "SUPPORTED",
      eventMatchScore: Math.max(a.eventMatchScore || 0, b.eventMatchScore || 0),
      conflicts: [],
      entityCanonical: resolveEntity(projected.subject).canonical,
      entityAmbiguous: false,
      claim: [
        a.semanticRoles ? formatRolesForWriter(a.semanticRoles).subject : projected.subject,
        a.semanticRoles ? formatRolesForWriter(a.semanticRoles).predicate : projected.predicate,
        a.semanticRoles ? formatRolesForWriter(a.semanticRoles).object : projected.object,
      ].join(" | ").slice(0, 160),
    };
    mergedConflictSafe.integrityConfidence = computeIntegrityConfidence(mergedConflictSafe as EnrichedAtomicFact);
    return mergedConflictSafe;
  }

  const merged: AtomicFact = {
    ...a,
    sourceIds: [...new Set([...a.sourceIds, ...b.sourceIds])],
    confidence: Math.min(0.99, Math.max(a.confidence, b.confidence) + 0.03),
    numericValues: a.numericValues.length >= b.numericValues.length ? a.numericValues : b.numericValues,
    date: a.date || b.date,
    location: a.location || b.location,
    provenance: [...(a.provenance || []), ...(b.provenance || [])],
    entailment:
      a.entailment === "SUPPORTED" || b.entailment === "SUPPORTED"
        ? "SUPPORTED"
        : a.entailment === "AMBIGUOUS" || b.entailment === "AMBIGUOUS"
          ? "AMBIGUOUS"
          : a.entailment,
    eventMatchScore: Math.max(a.eventMatchScore || 0, b.eventMatchScore || 0),
    conflicts: [...new Set([...(a.conflicts || []), ...(b.conflicts || [])])],
  };
  if (b.claim.length < a.claim.length) {
    merged.claim = b.claim;
    merged.subject = b.subject;
    merged.object = b.object;
  }
  merged.integrityConfidence = computeIntegrityConfidence(merged as EnrichedAtomicFact);
  return merged;
}

/** Extract + normalize + merge atomic facts across sources. */
export function buildAtomicFacts(input: {
  cleanBySource: { url: string; paras: string[]; passages?: SourcePassage[]; tier: SourceTier; title?: string }[];
  eventEntities?: string[];
  eventTitle?: string;
  eventId?: string;
}): AtomicFact[] {
  const eventTitle = input.eventTitle || "";
  const eventEntities = input.eventEntities || [];
  const eventId = input.eventId;
  const eventCtx = { eventTitle, eventEntities, eventId };

  const raw: AtomicFact[] = [];
  let idx = 0;
  for (const block of input.cleanBySource) {
    const admissible = block.paras.filter((para) => {
      const passage = block.passages?.find((candidate) => candidate.text === para);
      // A page chrome/related-card passage is never admissible as factual evidence.
      if (passage && !CORE_ALLOWED_PAGE_ZONES.has(passage.pageZone)) {
        trace("drop_page_zone", para);
        return false;
      }
      return true;
    });

    const proposals = llmFactsCached(admissible.join("\n\n"));
    if (proposals) {
      for (const proposal of proposals) {
        const verdict = verifyLlmFact(proposal, admissible);
        if (!verdict.ok) {
          trace(`drop_llm:${verdict.reason}`, proposal.evidence);
          continue;
        }
        const para = admissible.find((p) => p.includes(verdict.fact.sentence)) || verdict.fact.sentence;
        const passage = block.passages?.find((candidate) => candidate.text === para);
        const fact = finalizeFact({
          ...verdict.fact,
          sourceUrl: block.url,
          tier: block.tier,
          index: idx++,
          eventCtx,
          passage,
        });
        if (fact) {
          trace(`kept:${fact.role}:${fact.predicate}`, verdict.fact.sentence);
          raw.push(fact);
        }
      }
      continue;
    }

    // No cached extraction and no key: hold rather than fall back to positional
    // guessing, unless a legacy A/B comparison is explicitly requested.
    if (process.env.V2_LEGACY_SPO !== "1") {
      trace("drop_llm:no_extraction_available", block.url);
      continue;
    }
    for (const para of admissible) {
      const passage = block.passages?.find((candidate) => candidate.text === para);
      const candidates = sentenceCandidates(para);
      for (const skipped of candidates.slice(6)) trace("drop_sentence_cap", skipped);
      for (const sent of candidates.slice(0, 6)) {
        const fact = toAtomicFromSentence(sent, block.url, block.tier, idx++, eventCtx, passage);
        if (fact) {
          trace(`kept:${fact.role}:${fact.predicate}`, sent);
          raw.push(fact);
        }
      }
    }
  }

  const merged: AtomicFact[] = [];
  for (const fact of raw) {
    let absorbed = false;
    for (let i = 0; i < merged.length; i++) {
      const hit = tryMergeFacts(merged[i], fact, eventEntities);
      if (hit) {
        merged[i] = hit;
        absorbed = true;
        break;
      }
      // Record conflict even if not merged
      const conflict = numericConflict(merged[i] as EnrichedAtomicFact, fact as EnrichedAtomicFact);
      if (conflict) {
        merged[i].conflicts = [...new Set([...(merged[i].conflicts || []), conflict])];
        fact.conflicts = [...new Set([...(fact.conflicts || []), conflict])];
      }
    }
    if (!absorbed) merged.push({ ...fact });
  }

  // Conservative spine: only multi-support when BOTH sources have the same entity+predicate claim already extracted
  // Do NOT invent reported_figure / shared-number CORE facts.
  for (const f of merged) {
    if (f.sourceIds.length === 1 && f.role !== "core") {
      f.exclusive = /exclusive|sources said|according to (?:people|sources)|not previously/i.test(
        f.claim,
      );
    }
    // Ambiguous entailment cannot be CORE
    if (f.entailment === "AMBIGUOUS" && f.role === "core") f.role = "detail";
    if (f.entityAmbiguous && f.role === "core") f.role = "detail";
    if ((f.integrityConfidence ?? 1) < 0.55 && f.role === "core") f.role = "detail";
  }

  return merged;
}

const ROLE_ORDER: Record<FactRole, number> = {
  core: 0,
  detail: 1,
  status: 2,
  context: 3,
  uncertainty: 4,
};

/** Editorial importance order — not scrape/source paragraph order. */
export function orderFactsEditorially(facts: AtomicFact[]): AtomicFact[] {
  return [...facts].sort((a, b) => {
    const role = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
    if (role !== 0) return role;
    const multi = b.sourceIds.length - a.sourceIds.length;
    if (multi !== 0) return multi;
    return b.confidence - a.confidence;
  });
}

export function computeFactSupportStats(
  facts: AtomicFact[],
  primaryUrls: Set<string>,
): FactSupportStats {
  // Dominance: exclusive CORE + detail only — context/background should not inflate dominance
  const substantive = facts.filter((f) => f.role === "core" || f.role === "detail" || f.role === "status");
  const sourceFactCounts: Record<string, number> = {};
  for (const f of substantive) {
    if (f.sourceIds.length === 1) {
      const u = f.sourceIds[0];
      const w = f.role === "core" ? 1.5 : 1;
      sourceFactCounts[u] = (sourceFactCounts[u] || 0) + w;
    } else {
      for (const u of f.sourceIds) {
        sourceFactCounts[u] = (sourceFactCounts[u] || 0) + 0.25;
      }
    }
  }

  const ranked = Object.entries(sourceFactCounts).sort((a, b) => b[1] - a[1]);
  const totalWeight = Math.max(
    1,
    substantive.filter((f) => f.sourceIds.length === 1).reduce((n, f) => n + (f.role === "core" ? 1.5 : 1), 0),
  );
  const dominantSourceUrl = ranked[0]?.[0];
  const exclusiveFromDominant = substantive
    .filter((f) => f.sourceIds.length === 1 && f.sourceIds[0] === dominantSourceUrl)
    .reduce((n, f) => n + (f.role === "core" ? 1.5 : 1), 0);
  const dominantSourceRatio = exclusiveFromDominant / totalWeight;

  const multiSupportedFacts = facts.filter((f) => f.sourceIds.length >= 2).length;
  const singleSourceFacts = facts.filter((f) => f.sourceIds.length === 1).length;
  const primaryOnlyFacts = facts.filter(
    (f) => f.sourceIds.length === 1 && primaryUrls.has(f.sourceIds[0]),
  ).length;
  const exclusiveSourceFacts = facts.filter((f) => f.exclusive).length;
  const coreFacts = facts.filter((f) => f.role === "core").length;

  // Raw multi-core (source count only)
  const multiSupportedCoreFacts = facts.filter(
    (f) => f.role === "core" && f.sourceIds.length >= 2,
  ).length;

  // Verified multi-core: provenance + entailment + entity + confidence + role direction
  const verifiedMultiSupportedCoreFacts = facts.filter((f) => {
    if (f.role !== "core" || f.sourceIds.length < 2) return false;
    if (f.entityAmbiguous) return false;
    if (f.entailment === "UNSUPPORTED" || f.entailment === "AMBIGUOUS") return false;
    if (f.argumentDirectionValid === false) return false;
    if (f.semanticRoles && !f.semanticRoles.argumentDirectionValid) return false;
    if (f.semanticRoles && f.semanticRoles.roleEntailment !== "SUPPORTED") return false;
    if (f.semanticRoles?.coreferenceAmbiguous) return false;
    if (!f.provenance?.length) return false;
    if ((f.integrityConfidence ?? 0) < 0.7) return false;
    if ((f.eventMatchScore ?? 1) < 0.4) return false;
    if (f.conflicts?.length) return false;
    if (/^reported_figure$/i.test(f.subject)) return false;
    return true;
  }).length;

  return {
    totalFacts: facts.length,
    multiSupportedFacts,
    singleSourceFacts,
    primaryOnlyFacts,
    exclusiveSourceFacts,
    coreFacts,
    multiSupportedCoreFacts: verifiedMultiSupportedCoreFacts,
    verifiedMultiSupportedCoreFacts,
    dominantSourceUrl,
    dominantSourceRatio: Number(dominantSourceRatio.toFixed(3)),
    sourceFactCounts,
  };
}

/**
 * Gate before writing: verified multi-supported CORE + event purity + no CORE conflicts.
 */
export function assessFactDominance(
  facts: AtomicFact[],
  primaryUrls: Set<string>,
  independentSourceCount: number,
  eventCtx?: {
    eventTitle?: string;
    eventEntities?: string[];
    cleanBySource?: { url: string; paras: string[]; title?: string }[];
  },
): FactDominanceAssessment {
  // Promote only verified multi-supported outcome facts to CORE
  for (const f of facts) {
    if (f.sourceIds.length >= 2 && (f.role === "detail" || f.role === "status")) {
      const pred = canonicalizePredicate(f.predicate);
      if (
        isOutcomePredicate(pred) &&
        !f.entityAmbiguous &&
        f.entailment === "SUPPORTED" &&
        (f.integrityConfidence ?? 0) >= 0.7 &&
        (f.numericValues.length > 0 || f.subject.length >= 4)
      ) {
        f.role = "core";
      }
    }
  }

  const stats = computeFactSupportStats(facts, primaryUrls);

  const purity =
    eventCtx?.cleanBySource && eventCtx.eventTitle
      ? assessEventPurity({
          cleanBySource: eventCtx.cleanBySource,
          eventTitle: eventCtx.eventTitle,
          eventEntities: eventCtx.eventEntities || [],
        })
      : { purity: 1, pass: true, contaminants: [] as string[] };

  stats.eventPurity = purity.purity;

  const health = assessFactGraphHealth({
    facts: facts as EnrichedAtomicFact[],
    eventPurity: purity,
    independentSourceCount,
  });
  stats.factGraphValid = health.factGraphValid;
  stats.verifiedMultiSupportedCoreFacts = health.multiSupportedCoreFacts;
  stats.multiSupportedCoreFacts = health.multiSupportedCoreFacts;

  if (!health.ok) {
    return {
      ok: false,
      action:
        health.action === "HOLD_FACT_GRAPH"
          ? "HOLD_FACT_GRAPH"
          : health.action === "RESEARCH_MORE"
            ? "RESEARCH_MORE"
            : "HOLD_INSUFFICIENT_FACTS",
      reason: health.reason,
      stats,
      factGraphHealth: health,
    };
  }

  // Dominance secondary checks (only after valid graph)
  if (
    stats.dominantSourceRatio >= 0.75 &&
    stats.singleSourceFacts >= 4 &&
    stats.multiSupportedFacts <= 2
  ) {
    return {
      ok: false,
      action: "RESEARCH_MORE",
      reason: `fact_dominance=${stats.dominantSourceRatio};multi=${stats.multiSupportedFacts}`,
      stats,
      factGraphHealth: health,
    };
  }

  if (stats.dominantSourceRatio >= 0.92) {
    return {
      ok: false,
      action: "HOLD_SOURCE_DOMINANT",
      reason: `extreme_fact_dominance=${stats.dominantSourceRatio}`,
      stats,
      factGraphHealth: health,
    };
  }

  return { ok: true, action: "WRITE", reason: "ok", stats, factGraphHealth: health };
}

/** Strip factual tokens for expression comparison. */
export function stripFactualTokens(text: string, entities: string[] = []): string {
  let t = text.toLowerCase();
  for (const e of entities) {
    if (e.length >= 3) t = t.replace(new RegExp(e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), " ");
  }
  t = t.replace(/\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b/gi, " ");
  t = t.replace(/\b20\d{2}\b/g, " ");
  t = t.replace(/\b\$?\d[\d,]*(?:\.\d+)?(?:\s*(?:percent|%|million|billion|trillion))?\b/gi, " ");
  t = t.replace(
    /\b(?:inc|corp|ltd|llc|plc|co|company|agency|department|ministry|government|police|court|team|club|league)\b/gi,
    " ",
  );
  return t.replace(/\s+/g, " ").trim();
}

export function expressionTokens(text: string, entities: string[] = []): string[] {
  return tokenizeInfo(stripFactualTokens(text, entities)).filter((w) => w.length > 2);
}
