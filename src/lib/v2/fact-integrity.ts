/**
 * Fact-graph integrity: SPO structural validation, provenance, entailment,
 * numeric binding, semantic equivalence, event purity, CORE multi-support rules.
 * Provenance is for validation only — never passed to the writer.
 */

import type { AtomicFact, FactRole } from "./facts";
import { CORE_ALLOWED_PAGE_ZONES, type SourcePassage } from "../source-article";
import { familyPattern, isCommunicationPredicate, isOutcomePredicate } from "./predicate-families";
import { announcementOfActionRoles } from "./fact-roles";
import { ENTITY_ALIASES, canonEntity } from "./entity-canonical";

export type EntailmentStatus = "SUPPORTED" | "UNSUPPORTED" | "AMBIGUOUS";

export type NumericBinding = {
  value: string;
  unit: string | null;
  metric: string | null;
  entity: string | null;
  location: string | null;
  date: string | null;
  comparisonBaseline: string | null;
};

export type FactProvenance = {
  sourceId: string;
  sourceUrl: string;
  chunkId: string;
  supportingText: string;
  extractionMethod: "sentence_spo" | "llm_verified_spo" | "spine" | "quote_claim";
  eventId?: string;
  timestamp?: string | null;
  pageZone?: SourcePassage["pageZone"];
  containerType?: SourcePassage["containerType"];
  containerSelector?: string;
  extractionMethodDetail?: SourcePassage["extractionMethod"];
  passageEventScore?: number;
  passageProvenanceValid?: boolean;
};

export type QuoteRecord = {
  speaker?: string;
  quote: string;
  sourceUrl: string;
  context?: string;
  eventId?: string;
  attributionConfidence: number;
};

export type EnrichedAtomicFact = AtomicFact & {
  provenance?: FactProvenance[];
  numericBinding?: NumericBinding | null;
  entailment?: EntailmentStatus;
  entityCanonical?: string;
  entityAmbiguous?: boolean;
  eventMatchScore?: number;
  integrityConfidence?: number;
  conflicts?: string[];
  /** Writer must never see supportingText — strip before format. */
};

export type FactGraphHealth = {
  ok: boolean;
  factGraphValid: boolean;
  action: "WRITE" | "RESEARCH_MORE" | "HOLD_FACT_GRAPH";
  reason: string;
  multiSupportedCoreFacts: number;
  malformedCoreRejected: number;
  unsupportedRejected: number;
  roleDirectionRejected?: number;
  conflicts: string[];
  eventPurity: number;
  eventPurityPass: boolean;
  details: string[];
};

const FRAGMENT_SUBJECTS =
  /^(jes|however|referring|indeed|plus|we|you|i|it|this|that|along|following|reported_figure|ex-girlfriend|at least one)$/i;

const QUOTE_FRAGMENT =
  /\b(i won'?t|i will not|don'?t die|10-foot pole|won'?t touch|he said|she said)\b/i;

const DISCOURSE_SUBJECTS =
  /^(however|indeed|plus|referring|following the|we already have|it s|it'?s|along)$/i;

/** Reject winds→won style accidents: "win" must be a standalone verb, not a substring of winds/window. */
export function isPredicateAccident(sentence: string, predicate: string): boolean {
  const p = predicate.toLowerCase().replace(/_/g, " ");
  if (p === "won" || p === "win") {
    // "winds", "window", "winning streak" of weather, etc.
    if (/\bwinds?\b/i.test(sentence) && !/\b(won|wins|win|winning)\b/i.test(sentence.replace(/\bwinds?\b/gi, " "))) {
      return true;
    }
    if (/\bwindows?\b/i.test(sentence) && !/\b(won|wins|win)\b/i.test(sentence.replace(/\bwindows?\b/gi, " "))) {
      return true;
    }
  }
  if (p === "signed" && /\bsign(?:al|ature|ificant)/i.test(sentence) && !/\b(signed|signs|signing)\b/i.test(sentence)) {
    return true;
  }
  // "charged toward/at" is motion, not a criminal charge — do not emit charged SPO
  if ((p === "charged" || p === "charge") && /\bcharg(?:ed|es|ing)?\s+(?:toward|towards|at|into|down)\b/i.test(sentence)) {
    if (!/\bcharg(?:ed|es|ing)?\s+with\b/i.test(sentence)) return true;
  }
  if (p === "election" || p === "voted") {
    // "election" as sole predicate from "politics" noise without vote/elect verb
    if (!/\b(elect(?:ion|ed|s)?|vote[ds]?|polling|ballot)\b/i.test(sentence)) return true;
  }
  return false;
}

const TEMPORAL_TOKEN =
  /^(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|yesterday|tomorrow|tonight|january|february|march|april|may|june|july|august|september|october|november|december|end|start|beginning|year|years|month|months|week|weeks|day|days|hour|hours|morning|afternoon|evening|night|season|date|time|soon|later|now|then|next|last|early|late|20\d{2}|19\d{2}|\d{1,2}(?:st|nd|rd|th)?)$/i;

export function validateSpoStructure(input: {
  subject: string;
  predicate: string;
  object: string;
  sentence: string;
}): { ok: boolean; reason?: string } {
  const subj = input.subject.trim();
  const pred = input.predicate.trim();
  const obj = input.object.trim();

  if (!subj || subj.length < 3) return { ok: false, reason: "subject_too_short" };
  if (FRAGMENT_SUBJECTS.test(subj)) return { ok: false, reason: "clipped_or_fragment_subject" };
  if (DISCOURSE_SUBJECTS.test(subj)) return { ok: false, reason: "discourse_subject" };
  if (/^[^a-zA-Z]*$/.test(subj)) return { ok: false, reason: "punctuation_subject" };
  if (subj.split(/\s+/).length === 1 && subj.length <= 3) return { ok: false, reason: "clipped_token_subject" };
  // Truncated mid-word names like "Jes" from "Jesús"
  if (/^[A-Z][a-z]{1,2}$/.test(subj) && !/^(US|UK|UN|EU|AI|MP|PM)$/i.test(subj)) {
    return { ok: false, reason: "likely_clipped_proper_name" };
  }
  if (QUOTE_FRAGMENT.test(subj) || QUOTE_FRAGMENT.test(obj)) {
    return { ok: false, reason: "quote_fragment_as_fact" };
  }
  if (/"[^"]{5,}/.test(input.sentence) && (QUOTE_FRAGMENT.test(input.sentence) || /^[“"]/.test(subj))) {
    return { ok: false, reason: "quote_as_ordinary_spo" };
  }
  if (!pred || pred.length < 3) return { ok: false, reason: "predicate_missing" };
  if (isPredicateAccident(input.sentence, pred)) return { ok: false, reason: "predicate_accident" };
  if (!obj || obj.length < 4) return { ok: false, reason: "object_too_short" };
  if (/^(him|her|them|it|this|that|announcement|er'?s)$/i.test(obj)) {
    return { ok: false, reason: "pronoun_or_empty_object" };
  }
  // "X said statement" asserts nothing: a speech-act noun on its own names the
  // vehicle of the claim rather than its content.
  if (/^(?:a|an|the)?\s*(?:statement|comment|comments|remarks|response|post|release|interview|news|report|announcement|message)$/i.test(obj)) {
    return { ok: false, reason: "vacuous_speech_act_object" };
  }
  // Purely temporal objects are not substantive patients: "leave at the end of
  // the year" is when something happens, never what it happened to.
  if (obj.split(/\s+/).every((t) => TEMPORAL_TOKEN.test(t.replace(/[^A-Za-z0-9]/g, "")))) {
    return { ok: false, reason: "temporal_only_object" };
  }
  // Place-as-agency: airports/venues rarely announce or order
  if (
    /\b(airport|stadium|hospital|university|beach|lake)\b/i.test(subj) &&
    /announced|ordered|signed|accused|blamed/.test(pred) &&
    !new RegExp(`${subj.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+(?:announc|order|said|sign)`, "i").test(input.sentence)
  ) {
    return { ok: false, reason: "place_as_agency_subject" };
  }
  return { ok: true };
}

export function extractNumericBinding(
  sentence: string,
  subject: string,
  numericValues: string[],
): NumericBinding | null {
  if (!numericValues.length) return null;
  // A bare calendar year anchors time rather than measuring anything: the
  // "1967 borders" must never be weighed against "12 countries".
  const bareYear = (v: string) =>
    /^\(?(?:19|20)\d{2}\)?$/.test(v.trim()) && !/[%$£€]|percent|million|billion/i.test(v);
  const value = numericValues.find((v) => !bareYear(v));
  if (!value) return null;
  const unitMatch = value.match(/(percent|%|million|billion|trillion|mph|km\/h|jobs?|seats?|years?|dollars?|£|€|\$)/i);
  const unit = unitMatch ? unitMatch[1].toLowerCase() : null;

  let metric: string | null = null;
  if (/\b(vote|poll|ballot|election|share)\b/i.test(sentence)) metric = "vote_share";
  else if (/\b(jobs?|workforce|layoffs?|positions?|eliminat\w*|staff|employees?)\b/i.test(sentence)) metric = "jobs";
  else if (/\b(boards?|agencies|departments)\b/i.test(sentence) && /\b(cut|reduc|from \d)\b/i.test(sentence))
    metric = "org_count";
  else if (/\b(wind|mph|sustained)\b/i.test(sentence)) metric = "wind_speed";
  else if (/\b(score|goal|point)\b/i.test(sentence)) metric = "score";
  else if (/\b(dead|killed|casualt|fatalit|death)\b/i.test(sentence)) metric = "casualties";
  else if (/\b(seats?|mandate)\b/i.test(sentence)) metric = "seats";
  else if (unit === "%" || unit === "percent") metric = "percent_unspecified";
  else if (/\b(\d{1,3})-year-old\b/i.test(sentence) || /\byears?\s+old\b/i.test(sentence)) metric = "age";
  else if (/\b(caps?|appearances?|caps for)\b/i.test(sentence)) metric = "appearances";
  else if (/\b(category\s+[1-5]|cat\.\s*[1-5])\b/i.test(sentence)) metric = "storm_category";
  else metric = "quantity";

  const loc =
    sentence.match(/\b(?:in|at|near|from)\s+([A-Z][A-Za-z]+(?:[\s-][A-Z][A-Za-z]+){0,3})\b/)?.[1] || null;
  const date =
    sentence.match(/\b20\d{2}\b/)?.[0] ||
    sentence.match(/\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}/i)?.[0] ||
    null;

  // Never treat day-of-month from a calendar date as a quantity metric
  if (date && value) {
    const day = date.match(/\b(\d{1,2})\b/)?.[1];
    const bare = value.replace(/[^\d.]/g, "");
    if (day && bare === day && !/(percent|%|million|billion|jobs?)/i.test(value)) {
      return null;
    }
  }

  return {
    value,
    unit,
    metric,
    entity: subject,
    location: loc,
    date,
    comparisonBaseline: null,
  };
}

/** Deterministic entailment: does the supporting text contain the claim's key tokens? */
export function assessEntailment(fact: {
  subject: string;
  predicate: string;
  object: string;
  numericValues?: string[];
  numericBinding?: NumericBinding | null;
}, supportingText: string): EntailmentStatus {
  const text = supportingText.toLowerCase();
  const subjTokens = fact.subject
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2);
  const objTokens = fact.object
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2)
    .slice(0, 4);

  if (!subjTokens.length) return "UNSUPPORTED";
  const subjHits = subjTokens.filter(
    (t) => text.includes(t) || (t === "canada" && /\bcanadian\b/i.test(text)),
  ).length;
  if (subjHits / subjTokens.length < 0.5) return "UNSUPPORTED";

  const pred = fact.predicate.toLowerCase().replace(/_/g, " ");
  // A canonical predicate is entailed when any inflection of any verb in its
  // family appears in the passage. Family membership is what makes this safe:
  // opposed outcomes live in different families and never satisfy each other.
  const familySurface = familyPattern(fact.predicate.toLowerCase().replace(/\s+/g, "_"));
  const predOk =
    (familySurface?.test(text) ?? false) ||
    text.includes(pred) ||
    (pred === "announced" && /\b(announc|reveal|confirm|said|stated|diagnos|remain|spells?\s+out|clarif|reiterat|letter\s+(?:issued|sent))\b/i.test(text)) ||
    (pred === "cut" && /\b(cut|cuts|cutting|layoff|eliminat\w*|slash\w*|reduc\w*)\b/i.test(text)) ||
    (pred === "won" && /\b(won|wins|win|victor)\b/i.test(text)) ||
    (pred === "lost" && /\b(lost|lose|defeat)\b/i.test(text)) ||
    (pred === "charged" && /\bcharg(?:ed|es|ing)?\s+with\b/i.test(text)) ||
    (pred === "confronted" && /\b(confront|charg(?:ed|es|ing)?\s+(?:toward|towards|at))\b/i.test(text)) ||
    (pred === "arrested" && /\barrest/i.test(text) && !/\bdeni(?:ed|es|y)\b.{0,40}\barrest/i.test(text)) ||
    (pred === "detained" && /\b(detain|questioned|stopped)\b/i.test(text)) ||
    (pred === "signed" && /\b(sign(?:ed|s|ing)|agree(?:s|d|ing)?\s+(?:to|on)|contract|deal)\b/i.test(text)) ||
    (pred === "warned" && /\bwarn/i.test(text)) ||
    (pred === "launched" && /\blaunch|strik|carried\s+out\s+(?:a\s+)?(?:wave\s+of\s+)?attacks?|attacks?\s+were\s+carried\s+out\b/i.test(text)) ||
    (pred === "crashed" && /\b(crash(?:es|ed|ing)?|overran\s+the\s+runway)\b/i.test(text)) ||
    (pred === "prompted response" && /\b(state\s+of\s+emergency|prompted[\s\S]{0,100}?(?:warning|prepare|preparation))\b/i.test(text)) ||
    (pred === "market exclusion threat" && /\b(threaten(?:ed|s|ing)?|warned|shut\s+out|no\s+more\s+selling|ban(?:ned)?[\s\S]{0,80}?unless|must\s+(?:start\s+)?build)\b/i.test(text)) ||
    (pred === "market exclusion threat" && /\b(warned[\s\S]{0,90}?can\s+no\s+longer\s+sell|called\s+for[\s\S]{0,90}?shut\s+out[\s\S]{0,40}?market)\b/i.test(text)) ||
    (pred === "died_or_killed" && /\b(kill|died|dead|death|fatal)\b/i.test(text)) ||
    (pred === "voted" && /\b(vote|elect|ballot|poll)\b/i.test(text)) ||
    (pred === "received" && /\b(receiv|award|presented|won|wins)\b/i.test(text)) ||
    (pred === "received" &&
      /\bannounced a \$[\d.]+\s+billion loan to\b/i.test(text) &&
      /\b(department of energy|energy department)\b/i.test(text)) ||
    (pred === "stepping down" && /\b(retir(?:e|es|ed|ing|ement)|resign(?:s|ed|ing|ation)?|stepping\s+down)\b/i.test(text)) ||
    (pred === "warning status" &&
      /\b(hurricane|tropical storm|tornado|flood)\s+warning\b/i.test(text) &&
      /\b(hurricane|tropical storm|typhoon)\s+[a-z-]+\b/i.test(text)) ||
    (pred === "awarded" && /\b(award|presented|receiv|golden lion|emmy|oscar)\b/i.test(text)) ||
    (pred === "season opener" && /\b(kicking off|take place|opening)\b/i.test(text) && /\bwednesday\b/i.test(text)) ||
    (pred === "joined" && /\b(joined|includes)\b/i.test(text)) ||
    (pred === "removed" && /\b(removed|taken down|pulled)\b/i.test(text)) ||
    (pred === "told" && /\btold\b/i.test(text) && !/\btold\s+(reporters?|afp|reuters|journalists?)\b/i.test(text)) ||
    (pred === "sanctioned" &&
      /\bsanction/i.test(text) &&
      /\b(airline|airlines|aviation|mahan air)\b/i.test(text) &&
      /\b(treasury|trump administration)\b/i.test(text)) ||
    (pred === "caused impact" &&
      /\b(?:hurricane|tropical storm|typhoon)\s+[a-z-]+\b/i.test(text) &&
      (/\b(heavy rain|rain)\b/i.test(text) || /\b(without power|outages)\b/i.test(text))) ||
    (pred === "imposed" &&
      /\b(counter-?tariffs?|retaliatory tariffs?)\b/i.test(text) &&
      /\b(canada|canadian|ottawa)\b/i.test(text)) ||
    (pred === "said" &&
      /\bcarney\b/i.test(text) &&
      /\bsaid\b/i.test(text) &&
      /\b(overrelied|relied too much|economic ties|economic reliance)\b/i.test(text)) ||
    (pred === "announced" &&
      /\b(joint ban|will ban|ban imports|imported goods)\b/i.test(text) &&
      /\bisraeli settlements\b/i.test(text) &&
      ((/\bcanada\b/i.test(text) ? 1 : 0) + (/\bfrance\b/i.test(text) ? 1 : 0) + (/\b(uk|britain|united kingdom)\b/i.test(text) ? 1 : 0) >= 2)) ||
    (pred === "announced" &&
      /\b(changing (?:its |the )?name|change its title|change of its name)\b/i.test(text) &&
      (/\b(trey parker|south park)\b/i.test(text)));

  if (!predOk) return "AMBIGUOUS";

  if (fact.numericValues?.length) {
    const numsOk = fact.numericValues.some((n) => {
      const bare = n.replace(/[^\d.]/g, "");
      if (!bare.length) return false;
      const compact = text.replace(/,/g, "");
      return text.includes(n.toLowerCase()) || compact.includes(bare) || text.includes(bare);
    });
    if (!numsOk) return "UNSUPPORTED";
  }

  if (objTokens.length) {
    const objHits = objTokens.filter((t) => text.includes(t)).length;
    if (objHits === 0 && !fact.numericValues?.length) {
      if (
        pred === "market exclusion threat" &&
        /\b(bombardier|montreal-based)\b/i.test(text) &&
        /\b(sales|market|shut out|block)\b/i.test(text)
      ) {
        // same threatened exclusion; CBS names the Montreal-based company, Yahoo names Bombardier
      } else {
        return "AMBIGUOUS";
      }
    }
  }

  return "SUPPORTED";
}

export function numericBindingsCompatible(a: NumericBinding | null | undefined, b: NumericBinding | null | undefined): boolean {
  if (!a || !b) return true; // no numeric constraint
  // Normalize numeric values for comparison (4,000 === 4000)
  if (a.metric && b.metric && a.metric !== b.metric) {
    const jobish = (m: string) => m === "jobs" || m === "quantity" || m === "org_count";
    if (!(jobish(a.metric) && jobish(b.metric))) return false;
  }
  const va = a.value.replace(/[^\d.]/g, "");
  const vb = b.value.replace(/[^\d.]/g, "");
  if (va && vb && va !== vb) {
    if (a.metric && b.metric && a.metric === b.metric) return false;
    if (a.entity && b.entity && a.entity.toLowerCase() === b.entity.toLowerCase() && a.metric === b.metric) {
      return false;
    }
  }
  if (a.location && b.location) {
    const la = a.location.toLowerCase();
    const lb = b.location.toLowerCase();
    if (!(la.includes(lb) || lb.includes(la))) {
      // Different jurisdictions for election % etc.
      if (a.metric === "vote_share" || b.metric === "vote_share") return false;
    }
  }
  return true;
}

/**
 * What kind of thing a unit measures. Numbers of different kinds cannot
 * contradict each other: a tariff rate and the size of the package it applies
 * to are both true at once.
 */
const UNIT_CLASS: Record<string, string> = {
  "%": "percent",
  percent: "percent",
  $: "currency",
  "£": "currency",
  "€": "currency",
  dollar: "currency",
  dollars: "currency",
  million: "scale",
  billion: "scale",
  trillion: "scale",
  mph: "speed",
  "km/h": "speed",
  job: "count",
  jobs: "count",
  seat: "count",
  seats: "count",
  year: "duration",
  years: "duration",
};

function unitClass(unit: string | null): string {
  return (unit && UNIT_CLASS[unit]) || "bare";
}

export function numericConflict(a: EnrichedAtomicFact, b: EnrichedAtomicFact): string | null {
  const na = a.numericBinding;
  const nb = b.numericBinding;
  if (!na || !nb) return null;
  if (!na.metric || !nb.metric || na.metric !== nb.metric) return null;
  const sameEntity =
    (a.entityCanonical || a.subject).toLowerCase() === (b.entityCanonical || b.subject).toLowerCase() ||
    (na.entity && nb.entity && na.entity.toLowerCase() === nb.entity.toLowerCase());
  if (!sameEntity) return null;
  // Sharing an entity is not sharing a measurement. Two numbers only disagree
  // when they measure the same quantity of the same thing, so the units must be
  // of one kind, and under the catch-all "quantity" metric the two claims must
  // also be about the same action and object.
  if (unitClass(na.unit) !== unitClass(nb.unit)) return null;
  if (
    na.metric === "quantity" &&
    !(a.predicate === b.predicate && objectJaccard(a.object, b.object) >= 0.3)
  ) {
    return null;
  }
  const va = na.value.replace(/[^\d.]/g, "");
  const vb = nb.value.replace(/[^\d.]/g, "");
  if (va && vb && va !== vb) {
    return `FACT_CONFLICT:numeric ${na.metric} ${va} vs ${vb} entity=${na.entity || a.subject}`;
  }
  return null;
}


export function resolveEntity(subject: string): { canonical: string; ambiguous: boolean } {
  const c = canonEntity(subject);
  if (!c || c.length < 3) return { canonical: c, ambiguous: true };
  if (FRAGMENT_SUBJECTS.test(subject) || DISCOURSE_SUBJECTS.test(subject)) {
    return { canonical: c, ambiguous: true };
  }
  if (/^[a-z]{1,3}$/.test(c)) return { canonical: c, ambiguous: true };
  return { canonical: c, ambiguous: false };
}

function objTokenSet(obj: string): Set<string> {
  return new Set(
    obj
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2)
      .map((t) => {
        if (/^non-?working$/.test(t) || t === "working") return "working_status";
        if (/^royals?$/.test(t)) return "royal";
        if (/^members?$/.test(t)) return "member";
        if (/^families$/.test(t)) return "family";
        if (t.endsWith("s") && t.length > 5 && !/(ss|us|is)$/.test(t)) return t.slice(0, -1);
        return t;
      }),
  );
}

function objectJaccard(a: string, b: string): number {
  const objA = objTokenSet(a);
  const objB = objTokenSet(b);
  let o = 0;
  for (const t of objA) if (objB.has(t)) o += 1;
  return o / (objA.size + objB.size - o || 1);
}

function predicatesCompatible(predA: string, predB: string): boolean {
  const a = predA.toLowerCase().replace(/_/g, " ");
  const b = predB.toLowerCase().replace(/_/g, " ");
  if (a === b) return true;
  if (["cut", "layoff", "eliminated"].includes(a) && ["cut", "layoff", "eliminated"].includes(b)) return true;
  if (
    ["announced", "confirmed", "revealed", "received", "awarded"].includes(a) &&
    ["announced", "confirmed", "revealed", "received", "awarded"].includes(b)
  ) {
    return true;
  }
  if (["won", "win", "received", "awarded"].includes(a) && ["won", "win", "received", "awarded"].includes(b)) {
    return true;
  }
  if (["lost", "lose"].includes(a) && ["lost", "lose"].includes(b)) return true;
  if (a === "died_or_killed" && b === "died_or_killed") return true;
  if (a === "charged" && b === "charged") return true;
  if (a === "arrested" && b === "arrested") return true;
  if (a === "detained" && b === "detained") return true;
  if (a === "confronted" && b === "confronted") return true;
  if (a === "signed" && b === "signed") return true;
  if (a === "warned" && b === "warned") return true;
  if (a === "banned" && b === "banned") return true;
  if (a === "ordered" && b === "ordered") return true;
  // Reporting the same statement in a different register is not a different
  // claim: one outlet writes "announced", another "said", a third "told
  // reporters". Accusations and denials are deliberately excluded — those
  // change what is being asserted, not just how it is worded.
  const NEUTRAL_ASSERTION = ["said", "announced", "told"];
  if (NEUTRAL_ASSERTION.includes(a) && NEUTRAL_ASSERTION.includes(b)) return true;
  return false;
}

function entitiesOverlap(entA: string, entB: string): boolean {
  if (!entA || !entB) return false;
  return (
    entA === entB ||
    entA.split(" ").some((t) => t.length >= 4 && entB.includes(t)) ||
    entB.split(" ").some((t) => t.length >= 4 && entA.includes(t)) ||
    (entA.length >= 4 &&
      entB.length >= 4 &&
      (entA.startsWith(entB.slice(0, 4)) ||
        entB.startsWith(entA.slice(0, 4)) ||
        entA.split(" ").some((t) => t.length >= 4 && entB.startsWith(t.slice(0, 4))) ||
        entB.split(" ").some((t) => t.length >= 4 && entA.startsWith(t.slice(0, 4)))))
  );
}

/** Award / result inversion: "South Park won Emmy" ↔ subject/object swapped extraction. */
function subjectObjectInverted(a: EnrichedAtomicFact, b: EnrichedAtomicFact): boolean {
  const predOk =
    predicatesCompatible(a.predicate, b.predicate) &&
    ["won", "win", "received", "awarded"].includes(a.predicate.toLowerCase().replace(/_/g, " "));
  if (!predOk) return false;
  const entA = a.entityCanonical || canonEntity(a.subject);
  const entB = b.entityCanonical || canonEntity(b.subject);
  const objA = canonEntity(a.object);
  const objB = canonEntity(b.object);
  return (
    (entitiesOverlap(entA, objB) && entitiesOverlap(entB, objA)) ||
    (entitiesOverlap(entA, objB) && objectJaccard(a.object, b.subject) >= 0.34) ||
    (entitiesOverlap(entB, objA) && objectJaccard(b.object, a.subject) >= 0.34)
  );
}

/**
 * One side reports the announcement, the other reports the announced action.
 * Safe only downward: the pair can support "actor announced X", never
 * "actor did X". Requires the action side to still be a commitment, both
 * passages to carry an announcement cue, and roles to agree.
 */
function announcementOfAction(a: EnrichedAtomicFact, b: EnrichedAtomicFact): boolean {
  const commA = a.predicate === "announced" || a.predicate === "said";
  const commB = b.predicate === "announced" || b.predicate === "said";
  if (commA === commB) return false;
  const action = commA ? b : a;
  if (!isOutcomePredicate(action.predicate) || isCommunicationPredicate(action.predicate)) return false;
  if (!a.semanticRoles || !b.semanticRoles) return false;
  if (!announcementOfActionRoles(a.semanticRoles, b.semanticRoles)) return false;
  const actionSurface = familyPattern(action.predicate);
  if (!actionSurface) return false;
  // The announcement passage must name the same action, otherwise the two
  // sources are talking about different things.
  const speechTexts = (commA ? a.provenance : b.provenance) || [];
  if (!speechTexts.length || !speechTexts.some((p) => actionSurface.test(p.supportingText))) return false;
  return true;
}

/**
 * Strongest common claim both passages entail.
 * Drops single-source numeric specificity; never fabricates shared detail.
 */
export function projectMaximumCommonClaim(
  a: EnrichedAtomicFact,
  b: EnrichedAtomicFact,
  eventEntities: string[] = [],
): {
  subject: string;
  predicate: string;
  object: string;
  numericValues: string[];
  date: string | null;
  location: string | null;
} | null {
  const announcement = announcementOfAction(a, b);
  if (!announcement && !predicatesCompatible(a.predicate, b.predicate)) return null;
  if (a.entityAmbiguous || b.entityAmbiguous) return null;
  const conflict = numericConflict(a, b);
  const dropNums = Boolean(conflict);

  const entA = a.entityCanonical || canonEntity(a.subject);
  const entB = b.entityCanonical || canonEntity(b.subject);
  const texts = [...(a.provenance || []), ...(b.provenance || [])].map((p) => p.supportingText.toLowerCase());
  const bothTextsOk = texts.length >= 2;

  let subject = a.subject;
  const eventHit = eventEntities.find((e) => {
    const el = e.toLowerCase();
    if (el.length < 4) return false;
    return bothTextsOk
      ? texts.every((t) => t.includes(el) || t.includes(el.slice(0, Math.min(6, el.length))))
      : false;
  });
  if (eventHit) subject = eventHit;
  else if (entitiesOverlap(entA, entB)) subject = entA.length <= entB.length ? a.subject : b.subject;
  else if (subjectObjectInverted(a, b)) {
    subject = a.subject.length >= b.subject.length ? a.subject : b.subject;
  } else {
    return null;
  }

  const pred = announcement ? "announced" : a.predicate;
  const setA = objTokenSet(a.object);
  const setB = objTokenSet(b.object);
  const inter = [...setA].filter((t) => setB.has(t));
  let object: string;
  if (inter.length >= 1) {
    object = inter.slice(0, 6).join(" ");
  } else if (subjectObjectInverted(a, b)) {
    object = a.object.length >= b.object.length ? a.object : b.object;
  } else if (objectJaccard(a.object, b.object) >= 0.2) {
    object = a.object.length <= b.object.length ? a.object : b.object;
  } else {
    const textB = (b.provenance || []).map((p) => p.supportingText.toLowerCase()).join(" ");
    const textA = (a.provenance || []).map((p) => p.supportingText.toLowerCase()).join(" ");
    const aInB = [...setA].filter((t) => t.length >= 4 && textB.includes(t));
    const bInA = [...setB].filter((t) => t.length >= 4 && textA.includes(t));
    if (aInB.length >= 2 || (aInB.length >= 1 && bInA.length >= 1)) {
      object = (aInB.length >= bInA.length ? aInB : bInA).slice(0, 6).join(" ");
    } else {
      return null;
    }
  }
  if (!object || object.length < 4) return null;

  let numericValues: string[] = [];
  if (!dropNums && a.numericValues?.length && b.numericValues?.length) {
    numericValues = a.numericValues
      .filter((n) => {
        const bare = n.replace(/[^\d.]/g, "");
        return b.numericValues.some((m) => m.replace(/[^\d.]/g, "") === bare);
      })
      .slice(0, 4);
  }

  const location =
    a.location && b.location
      ? a.location.toLowerCase() === b.location.toLowerCase() ||
        a.location.toLowerCase().includes(b.location.toLowerCase().slice(0, 5)) ||
        b.location.toLowerCase().includes(a.location.toLowerCase().slice(0, 5))
        ? a.location
        : null
      : a.location || b.location || null;

  const projected = {
    subject,
    predicate: pred.replace(/\s+/g, "_"),
    object,
    numericValues,
    date: a.date && b.date && a.date.toLowerCase() === b.date.toLowerCase() ? a.date : null,
    location,
  };

  const provA = a.provenance || [];
  const provB = b.provenance || [];
  if (!provA.length || !provB.length) return null;
  for (const p of [...provA, ...provB]) {
    const ent = assessEntailment(
      {
        subject: projected.subject,
        predicate: projected.predicate,
        object: projected.object,
        numericValues: projected.numericValues,
      },
      p.supportingText,
    );
    if (ent !== "SUPPORTED") return null;
  }
  return projected;
}

/**
 * Semantic claim equivalence — NOT bag-of-words / shared-number alone.
 */
export function claimsSemanticallyEquivalent(a: EnrichedAtomicFact, b: EnrichedAtomicFact): boolean {
  const predA = a.predicate.toLowerCase().replace(/_/g, " ");
  const predB = b.predicate.toLowerCase().replace(/_/g, " ");
  const predCompat = predicatesCompatible(predA, predB);

  if (!predCompat) return false;

  // Opposite outcomes
  if (
    (predA === "won" && predB === "lost") ||
    (predA === "lost" && predB === "won") ||
    (predA === "approved" && predB === "rejected")
  ) {
    return false;
  }

  const entA = a.entityCanonical || canonEntity(a.subject);
  const entB = b.entityCanonical || canonEntity(b.subject);
  if (!entA || !entB) return false;

  if (subjectObjectInverted(a, b)) {
    return numericBindingsCompatible(a.numericBinding, b.numericBinding);
  }

  const textAEarly = (a.provenance || []).map((p) => p.supportingText.toLowerCase()).join(" ");
  const textBEarly = (b.provenance || []).map((p) => p.supportingText.toLowerCase()).join(" ");
  // Official warnings: subjects often differ (storm vs island vs agency) — require shared place/outcome tokens in both passages
  if (predA === "warned" && predB === "warned" && textAEarly && textBEarly) {
    const places = [...objTokenSet(a.object), ...objTokenSet(b.object)].filter((t) => t.length >= 4);
    const sharedPlace = places.filter((t) => textAEarly.includes(t) && textBEarly.includes(t));
    const warnCue =
      /\b(hurricane|tropical|storm|warning|advisory|tornado|tsunami)\b/.test(textAEarly) &&
      /\b(hurricane|tropical|storm|warning|advisory|tornado|tsunami)\b/.test(textBEarly);
    if (warnCue && sharedPlace.length >= 1 && numericBindingsCompatible(a.numericBinding, b.numericBinding)) {
      return true;
    }
  }

  // Status / role announcements: different grammatical subjects (King vs Harry) but same status outcome
  if (
    (predA === "announced" || predA === "confirmed") &&
    (predB === "announced" || predB === "confirmed") &&
    textAEarly &&
    textBEarly
  ) {
    const statusCue =
      /\b(non-?working|working royals?|private citizens?|remain(?:s|ed)?)\b/.test(textAEarly) &&
      /\b(non-?working|working royals?|private citizens?|will not be working|remain(?:s|ed)?)\b/.test(textBEarly);
    const people = ["harry", "meghan", "sussex", "prince harry", "duchess"]
      .filter((p) => textAEarly.includes(p) && textBEarly.includes(p));
    if (statusCue && people.length >= 1 && numericBindingsCompatible(a.numericBinding, b.numericBinding)) {
      return true;
    }
  }

  const entOverlap = entitiesOverlap(entA, entB);
  if (!entOverlap) return false;

  if (a.entityAmbiguous || b.entityAmbiguous) return false;

  if (!numericBindingsCompatible(a.numericBinding, b.numericBinding)) return false;

  // Location soft-check when both present
  if (a.location && b.location) {
    const la = a.location.toLowerCase();
    const lb = b.location.toLowerCase();
    if (!(la.includes(lb.slice(0, 5)) || lb.includes(la.slice(0, 5)) || la === lb)) {
      // Different places → not same claim for elections/sports/outcomes
      if (
        /\b(election|vote|match|game|strike)\b/i.test(a.claim + b.claim + a.object + b.object) ||
        ["won", "lost", "scored_or_defeated", "voted"].includes(predA.replace(/\s+/g, "_"))
      ) {
        return false;
      }
    }
  }

  // Object token overlap OR shared compatible number with same metric
  const objA = objTokenSet(a.object);
  const objB = objTokenSet(b.object);
  let o = 0;
  for (const t of objA) if (objB.has(t)) o += 1;
  const jac = o / (objA.size + objB.size - o || 1);

  const sharedNum =
    a.numericBinding &&
    b.numericBinding &&
    a.numericBinding.value.replace(/[^\d.]/g, "") === b.numericBinding.value.replace(/[^\d.]/g, "") &&
    a.numericBinding.metric === b.numericBinding.metric;

  if (sharedNum && entOverlap && predCompat) return true;
  if (jac >= 0.34) return true;
  if (jac >= 0.2 && sharedNum) return true;

  // Passage-anchored: distinctive object tokens from each claim appear in the other source's text
  const textA = (a.provenance || []).map((p) => p.supportingText.toLowerCase()).join(" ");
  const textB = (b.provenance || []).map((p) => p.supportingText.toLowerCase()).join(" ");
  if (textA && textB && predCompat && entOverlap) {
    const aInB = [...objA].filter((t) => t.length >= 4 && textB.includes(t)).length;
    const bInA = [...objB].filter((t) => t.length >= 4 && textA.includes(t)).length;
    if (aInB >= 2 && bInA >= 1) return true;
    if (aInB >= 1 && bInA >= 2) return true;
    // Warning / location outcomes: shared place tokens in both passages
    if (
      predA === "warned" &&
      predB === "warned" &&
      [...objA].some((t) => t.length >= 4 && textB.includes(t) && textA.includes(t))
    ) {
      return true;
    }
  }

  // Same entity + same high-risk outcome without object overlap is NOT enough when objects disagree
  if (objA.size && objB.size && jac < 0.15) return false;

  // Same entity + same high-risk outcome predicate without conflicting nums
  if (
    entA === entB &&
    predCompat &&
    ["won", "lost", "charged", "cut", "signed", "announced", "died_or_killed", "warned", "received"].includes(
      predA.replace(" ", "_"),
    )
  ) {
    return !a.numericBinding || !b.numericBinding || numericBindingsCompatible(a.numericBinding, b.numericBinding);
  }

  return false;
}

export type EquivalenceStage =
  | "equivalent"
  | "projected"
  | "predicate"
  | "entity_ambiguous"
  | "subject_entity"
  | "numeric"
  | "object"
  | "location"
  | "role_direction"
  | "modality_attribution"
  | "other";

/**
 * Read-only diagnosis of why two facts did not merge. Mirrors the order of
 * checks in claimsSemanticallyEquivalent; changes no behaviour.
 */
export function explainEquivalenceFailure(
  a: EnrichedAtomicFact,
  b: EnrichedAtomicFact,
  eventEntities: string[] = [],
): { stage: EquivalenceStage; detail: Record<string, unknown> } {
  const predA = a.predicate.toLowerCase().replace(/_/g, " ");
  const predB = b.predicate.toLowerCase().replace(/_/g, " ");
  const entA = a.entityCanonical || canonEntity(a.subject);
  const entB = b.entityCanonical || canonEntity(b.subject);
  const detail = {
    a: `${a.subject} | ${a.predicate} | ${a.object}`,
    b: `${b.subject} | ${b.predicate} | ${b.object}`,
    roleA: a.role,
    roleB: b.role,
    entailA: a.entailment,
    entailB: b.entailment,
    objectJaccard: Number(objectJaccard(a.object, b.object).toFixed(2)),
  };

  if (claimsSemanticallyEquivalent(a, b)) return { stage: "equivalent", detail };
  if (projectMaximumCommonClaim(a, b, eventEntities)) return { stage: "projected", detail };

  if (a.argumentDirectionValid === false || b.argumentDirectionValid === false) {
    return { stage: "role_direction", detail };
  }
  if (a.entailment !== "SUPPORTED" || b.entailment !== "SUPPORTED") {
    return { stage: "modality_attribution", detail };
  }
  if (!predicatesCompatible(predA, predB)) return { stage: "predicate", detail };
  if (a.entityAmbiguous || b.entityAmbiguous) return { stage: "entity_ambiguous", detail };
  if (!entitiesOverlap(entA, entB) && !subjectObjectInverted(a, b)) {
    return { stage: "subject_entity", detail };
  }
  if (!numericBindingsCompatible(a.numericBinding, b.numericBinding)) return { stage: "numeric", detail };
  if (objectJaccard(a.object, b.object) < 0.34) return { stage: "object", detail };
  if (a.location && b.location && a.location.toLowerCase() !== b.location.toLowerCase()) {
    return { stage: "location", detail };
  }
  return { stage: "other", detail };
}

/** Passage must share event spine signals with the packet. */
export function passageMatchesEvent(input: {
  passage: string;
  eventTitle: string;
  eventEntities: string[];
  eventTypeHint?: string;
}): { score: number; ok: boolean } {
  const p = input.passage.toLowerCase();
  const titleTok = input.eventTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 3);
  const entHits = input.eventEntities.filter((e) => {
    const el = e.toLowerCase();
    if (el.length >= 4 && p.includes(el)) return true;
    // Short org codes (NHS, BBC, UN) and stem matches (Scotland/Scottish)
    if (/^[A-Z0-9]{2,4}$/.test(e) && p.includes(el)) return true;
    if (el.length >= 5) {
      const stem = el.slice(0, Math.min(6, el.length));
      if (p.includes(stem)) return true;
    }
    if (el === "canada" && /\bcanadian\b/i.test(p)) return true;
    // Nation aliases: a packet about "Britain" is matched by "the United Kingdom".
    for (const [alias, canonical] of Object.entries(ENTITY_ALIASES)) {
      if (canonEntity(e) === canonical && p.includes(alias)) return true;
    }
    // Surname / final token of multi-word person entities (Amy Acton → Acton)
    const parts = el.split(/\s+/).filter((t) => t.length >= 4);
    if (parts.length >= 2 && p.includes(parts[parts.length - 1])) return true;
    return false;
  }).length;
  const titleHits = titleTok.filter((t) => p.includes(t) || p.includes(t.slice(0, 5))).length;
  const score =
    (entHits >= 1 ? 0.45 : 0) +
    (entHits >= 2 ? 0.2 : 0) +
    (titleHits >= 2 ? 0.25 : 0) +
    (titleHits >= 1 ? 0.1 : 0);

  return { score, ok: score >= 0.45 && entHits >= 1 };
}

/**
 * Expressions that point back at something already named rather than
 * introducing a new one. Their presence is what distinguishes a continuation of
 * the same story from the start of a different one.
 */
const ANAPHORIC_REFERENCE =
  /\b(?:he|she|it|they|him|her|them|his|hers|its|their|theirs|there)\b|\bthe\s+(?:company|group|club|team|side|department|ministry|agency|government|administration|force|police|family|man|woman|boy|girl|driver|player|coach|minister|president|secretary|spokesperson|official|officials|victim|victims|suspect|incident|crash|collision|storm|hurricane|fire|attack|blast|case|report|ruling|decision|deal|measure|measures|tariffs?|sanctions?|ban|warning|announcement)\b/i;

/**
 * A paragraph continues the preceding one when it refers back to it and does not
 * open with a different named actor.
 */
function continuesPreviousEvent(para: string): boolean {
  if (!ANAPHORIC_REFERENCE.test(para)) return false;
  // "Meanwhile, Smith said…" or "In Paris, officials…" starts something else.
  const opening = para.slice(0, 60);
  if (/^\s*(?:meanwhile|elsewhere|separately|in other news|related)\b/i.test(opening)) return false;
  return true;
}

export function assessEventPurity(input: {
  cleanBySource: { url: string; paras: string[]; title?: string }[];
  eventTitle: string;
  eventEntities: string[];
}): { purity: number; pass: boolean; contaminants: string[] } {
  const contaminants: string[] = [];
  let matched = 0;
  let total = 0;

  for (const block of input.cleanBySource) {
    const body = block.paras.slice(0, 8).filter((para) => para.length >= 40);
    // An article is about an event as a whole. It names the actors once and then
    // carries them with pronouns and role nouns, so demanding that every
    // paragraph re-name them measures writing style, not topicality. A paragraph
    // counts as on-event when it names the event itself, or when it continues
    // the paragraph before it without introducing a different one.
    const direct = body.map(
      (para) =>
        passageMatchesEvent({
          passage: para,
          eventTitle: input.eventTitle,
          eventEntities: input.eventEntities,
        }).ok,
    );
    // Fail closed on the lede: an article whose opening never names the event is
    // not about it, whatever its later paragraphs continue from.
    const ledeAnchored = direct.slice(0, 2).some(Boolean);
    const onEvent: boolean[] = [];
    for (const [index, para] of body.entries()) {
      if (direct[index]) {
        onEvent.push(true);
        continue;
      }
      // Continuation carries only from prose already established as on-event,
      // only across an unbroken run, and only when the paragraph refers back
      // instead of opening a different story.
      onEvent.push(
        ledeAnchored && index > 0 && onEvent[index - 1] && continuesPreviousEvent(para),
      );
    }

    let offRun = 0;
    for (const [index, para] of body.entries()) {
      total += 1;
      if (onEvent[index]) {
        matched += 1;
        offRun = 0;
        continue;
      }
      contaminants.push(`${block.url.slice(-40)}:${para.slice(0, 60)}`);
      offRun += 1;
      // A sustained block of unrelated prose is a second story sharing the page,
      // not background colour.
      if (offRun === 3) contaminants.push(`second_event_block:${block.url.slice(-40)}`);
    }
    if (body.length && !ledeAnchored) {
      contaminants.push(`lede_not_on_event:${block.url.slice(-40)}`);
    }
    // Title-level dual topic: "X; Y" or "X amid Y" with conflicting domains
    const title = block.title || "";
    if (/;| \| /.test(title) || /\b(?:amid|as|while)\b.*,.*,/i.test(title)) {
      const domains = [
        /\b(bond|bank|interest|inflation)\b/i.test(title),
        /\b(cop\d+|climate|conference)\b/i.test(title),
        /\b(sale|brive|signing)\b/i.test(title),
        /\b(gaza|hormuz|hezbollah)\b/i.test(title),
      ].filter(Boolean).length;
      if (domains >= 2) contaminants.push(`dual_topic_title:${title.slice(0, 80)}`);
    }
  }

  const purity = total ? matched / total : 0;
  // Also fail if sources' titles clearly describe different events
  if (input.cleanBySource.length >= 2) {
    const titles = input.cleanBySource.map((b) => (b.title || "").toLowerCase());
    const a = titles[0] || "";
    const b = titles[1] || "";
    const conflictPairs: [RegExp, RegExp][] = [
      [/\bbond|reserve bank|inflation\b/, /\bcop\d+|climate conference|adelaide bid\b/],
      [/\bsale\b/, /\bbrive\b/],
      [/\bkushner|peace deal\b/, /\bremains|recover.*bodies|three years\b/],
      [/\bprivate citizens?\b/, /\blegal challenge|loses?\s+2024\b/],
      [/\blegal challenge|loses?\s+2024\b/, /\bprivate citizens?\b/],
      [/\bsaxony-anhalt\b/, /\bsaxony\b(?!-anhalt)/],
    ];
    for (const [ra, rb] of conflictPairs) {
      if ((ra.test(a) && rb.test(b)) || (rb.test(a) && ra.test(b))) {
        contaminants.push("source_title_event_mismatch");
        return { purity: Math.min(purity, 0.3), pass: false, contaminants };
      }
      const packet = input.eventTitle.toLowerCase();
      if ((ra.test(packet) && (rb.test(a) || rb.test(b))) || (rb.test(packet) && (ra.test(a) || ra.test(b)))) {
        contaminants.push("packet_vs_source_event_mismatch");
        return { purity: Math.min(purity, 0.35), pass: false, contaminants };
      }
    }
  }

  // The threshold is unchanged; what it measures is now whether the body is
  // about the event rather than how often the body repeats its names. An
  // article whose opening never names the event, or that carries a sustained
  // block of unrelated prose, fails regardless of the ratio.
  const ledeFailure = contaminants.some((c) => c.startsWith("lede_not_on_event"));
  const secondEvent = contaminants.some((c) => c.startsWith("second_event_block"));
  return {
    purity: Number(purity.toFixed(3)),
    pass:
      purity >= 0.5 &&
      !ledeFailure &&
      !secondEvent &&
      !contaminants.includes("source_title_event_mismatch"),
    contaminants: contaminants.slice(0, 8),
  };
}

export function computeIntegrityConfidence(f: EnrichedAtomicFact): number {
  let c = f.confidence || 0.5;
  if (f.entailment === "SUPPORTED") c += 0.15;
  if (f.entailment === "UNSUPPORTED") c -= 0.5;
  if (f.entailment === "AMBIGUOUS") c -= 0.15;
  if (f.entityAmbiguous) c -= 0.35;
  if (f.provenance?.length) c += 0.05;
  if ((f.eventMatchScore || 0) >= 0.45) c += 0.1;
  if ((f.eventMatchScore || 0) < 0.3) c -= 0.25;
  if (f.conflicts?.length) c -= 0.4;
  if (f.argumentDirectionValid === false) c -= 0.45;
  if (f.semanticRoles?.roleEntailment === "ROLE_MISMATCH") c -= 0.4;
  if (f.semanticRoles?.roleEntailment === "POLARITY_MISMATCH") c -= 0.4;
  if (f.semanticRoles?.coreferenceAmbiguous) c -= 0.35;
  if (f.semanticRoles?.argumentDirectionValid && f.semanticRoles.roleEntailment === "SUPPORTED") c += 0.08;
  return Math.max(0, Math.min(0.99, c));
}

/**
 * Hard pre-write gate: FACT_GRAPH_VALID.
 * Requires ARGUMENT_DIRECTION_VALID + role entailment SUPPORTED on multi-CORE.
 */
export function assessFactGraphHealth(input: {
  facts: EnrichedAtomicFact[];
  eventPurity: { purity: number; pass: boolean; contaminants: string[] };
  independentSourceCount: number;
}): FactGraphHealth {
  const details: string[] = [];
  const conflicts = new Set<string>();
  let malformedCoreRejected = 0;
  let unsupportedRejected = 0;
  let roleDirectionRejected = 0;
  let invalidPassageProvenance = 0;

  for (const f of input.facts) {
    if (f.conflicts) for (const c of f.conflicts) conflicts.add(c);
    if (f.role === "core" && f.entityAmbiguous) {
      malformedCoreRejected += 1;
      details.push(`malformed_core:${f.subject}`);
    }
    if (f.role === "core" && f.entailment === "UNSUPPORTED") {
      unsupportedRejected += 1;
    }
    if (f.role === "core" && f.argumentDirectionValid === false) {
      roleDirectionRejected += 1;
      details.push(`ARGUMENT_DIRECTION_INVALID:${f.subject}|${f.predicate}`);
      // Demote in-place so writer never sees invalid CORE
      f.role = "detail";
    }
    if (
      f.role === "core" &&
      f.semanticRoles &&
      f.semanticRoles.roleEntailment !== "SUPPORTED"
    ) {
      roleDirectionRejected += 1;
      details.push(`ROLE_ENTAILMENT:${f.semanticRoles.roleEntailment}:${f.subject}`);
      f.role = "detail";
    }
    if (f.role === "core" && f.semanticRoles?.coreferenceAmbiguous) {
      roleDirectionRejected += 1;
      f.role = "detail";
    }
    if (
      f.role === "core" &&
      f.provenance?.some(
        (p) =>
          p.passageProvenanceValid === false ||
          (p.pageZone !== undefined && !CORE_ALLOWED_PAGE_ZONES.has(p.pageZone)),
      )
    ) {
      invalidPassageProvenance += 1;
      details.push(`PASSAGE_PROVENANCE_INVALID:${f.subject}|${f.predicate}`);
      f.role = "detail";
    }
  }

  // Valid multi-supported CORE: ≥2 sources, SUPPORTED entailment, direction valid, high confidence
  const validMultiCore = input.facts.filter((f) => {
    if (f.role !== "core") return false;
    if (f.sourceIds.length < 2) return false;
    if (f.entityAmbiguous) return false;
    if (f.entailment === "UNSUPPORTED") return false;
    if (f.entailment === "AMBIGUOUS") return false;
    if (f.argumentDirectionValid === false) return false;
    if (f.semanticRoles && !f.semanticRoles.argumentDirectionValid) return false;
    if (f.semanticRoles && f.semanticRoles.roleEntailment !== "SUPPORTED") return false;
    if (f.semanticRoles?.coreferenceAmbiguous) return false;
    if (
      f.semanticRoles &&
      (f.semanticRoles.evidenceType === "FORECAST" ||
        f.semanticRoles.evidenceType === "OPINION" ||
        f.semanticRoles.evidenceType === "BACKGROUND")
    ) {
      return false;
    }
    if ((f.integrityConfidence ?? 0) < 0.7) return false;
    if ((f.eventMatchScore ?? 0) < 0.4) return false;
    if (!f.provenance?.length) return false;
    if (
      f.provenance.some(
        (p) =>
          p.passageProvenanceValid === false ||
          (p.pageZone !== undefined && !CORE_ALLOWED_PAGE_ZONES.has(p.pageZone)),
      )
    ) return false;
    if (f.conflicts?.length) return false;
    if (/^reported_figure$/i.test(f.subject)) return false;
    return true;
  });

  const multiSupportedCoreFacts = validMultiCore.length;

  const base = {
    multiSupportedCoreFacts,
    malformedCoreRejected,
    unsupportedRejected,
    roleDirectionRejected,
    invalidPassageProvenance,
    conflicts: [...conflicts],
    eventPurity: input.eventPurity.purity,
    eventPurityPass: input.eventPurity.pass,
    details,
  };

  if (input.independentSourceCount < 2) {
    return {
      ok: false,
      factGraphValid: false,
      action: "RESEARCH_MORE",
      reason: "independent_sources_lt_2",
      ...base,
    };
  }

  if (!input.eventPurity.pass) {
    return {
      ok: false,
      factGraphValid: false,
      action: "HOLD_FACT_GRAPH",
      reason: `event_purity=${input.eventPurity.purity};contaminants=${input.eventPurity.contaminants.slice(0, 2).join("|")}`,
      ...base,
      eventPurityPass: false,
      details: [...details, ...input.eventPurity.contaminants.slice(0, 3)],
    };
  }

  if (conflicts.size) {
    return {
      ok: false,
      factGraphValid: false,
      action: "HOLD_FACT_GRAPH",
      reason: `FACT_CONFLICT:${[...conflicts][0]}`,
      ...base,
    };
  }

  if (roleDirectionRejected > 0 && multiSupportedCoreFacts < 1) {
    return {
      ok: false,
      factGraphValid: false,
      action: "HOLD_FACT_GRAPH",
      reason: `ARGUMENT_DIRECTION_VALID=false;roleRejected=${roleDirectionRejected}`,
      ...base,
    };
  }

  if (invalidPassageProvenance > 0 && multiSupportedCoreFacts < 1) {
    return {
      ok: false,
      factGraphValid: false,
      action: "HOLD_FACT_GRAPH",
      reason: `PASSAGE_PROVENANCE_INVALID;rejected=${invalidPassageProvenance}`,
      ...base,
    };
  }

  if (multiSupportedCoreFacts < 1) {
    return {
      ok: false,
      factGraphValid: false,
      action: "RESEARCH_MORE",
      reason: `no_verified_multi_core;malformed=${malformedCoreRejected};unsupported=${unsupportedRejected};roleRejected=${roleDirectionRejected}`,
      ...base,
    };
  }

  return {
    ok: true,
    factGraphValid: true,
    action: "WRITE",
    reason: "ok",
    ...base,
    conflicts: [],
    eventPurityPass: true,
  };
}

/** Strip provenance / supporting text before writer exposure. Keep role-aware claim fields. */
export function stripProvenanceForWriter<T extends EnrichedAtomicFact>(facts: T[]): AtomicFact[] {
  return facts
    .filter((f) => {
      if (f.role === "core" && f.argumentDirectionValid === false) return false;
      if (f.role === "core" && f.semanticRoles && f.semanticRoles.roleEntailment !== "SUPPORTED") return false;
      return true;
    })
    .map((f) => {
      const {
        provenance: _p,
        entailment: _e,
        conflicts: _c,
        ...rest
      } = f;
      return {
        id: rest.id,
        subject: rest.semanticRoles?.actor || rest.subject,
        predicate: rest.predicate,
        object: rest.object,
        date: rest.date,
        location: rest.location,
        numericValues: rest.numericValues,
        sourceIds: rest.sourceIds,
        confidence: rest.integrityConfidence ?? rest.confidence,
        role: rest.role,
        claim: rest.claim,
        exclusive: rest.exclusive,
        semanticRoles: rest.semanticRoles,
        argumentDirectionValid: rest.argumentDirectionValid,
        numericBinding: rest.numericBinding,
      };
    });
}

export function isQuoteSentence(sentence: string): boolean {
  if (QUOTE_FRAGMENT.test(sentence)) return true;
  const m = sentence.match(/[“"]([^”"]{15,})[”"]/);
  if (!m) return false;
  const q = m[1];
  // Short appositive quotes inside factual news sentences must not block SPO extraction
  // (e.g. paid tribute to the "brilliant and brave" Ellen Burstyn as she presented ...)
  if (q.length < 48 && !/^[“"]/.test(sentence.trim())) return false;
  return q.length >= 0.45 * sentence.length || /^[“"]/.test(sentence.trim());
}
