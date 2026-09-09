/**
 * The untrusted-LLM boundary.
 *
 * Everything the model returns is treated as a proposal about text we already
 * hold. A proposal is admitted only when the article demonstrably contains it:
 * the evidence must be a verbatim span, and every content word of the subject
 * and object must occur inside that span. A model that paraphrases, infers or
 * invents therefore produces nothing rather than something plausible.
 */
import type { LlmAtomicFact } from "./llm-extract";
import {
  matchPredicateFamily,
  controlledFamilyIds,
  familiesContradict,
} from "./predicate-families";

export type VerifiedLlmFact = {
  subject: string;
  predicate: string;
  object: string;
  sentence: string;
  date: string | null;
  location: string | null;
  quantity: string | null;
  announced: boolean;
  attributedTo: string | null;
};

export type VerifyResult =
  | { ok: true; fact: VerifiedLlmFact }
  | { ok: false; reason: string };

const CONTENT_STOP = new Set(
  `the a an and or of to in on at for from with by as that this it its their his her they them
   is are was were be been being has have had will would could should may might must not no
   who whom whose which what when where why how said says say told than then there here about
   into over under after before during between against up down out off but if so such more most
   other another new own same very just also only`.split(/\s+/),
);

function contentTokens(text: string): string[] {
  return normalize(text)
    .toLowerCase()
    .replace(/[^a-z0-9$£€%.\s-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((t) => t.length > 1 && !CONTENT_STOP.has(t));
}

function normalize(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Locate the model's evidence in the article. An exact match is required after
 * whitespace and quote-style normalisation only — a span the article does not
 * contain is a fabrication, however reasonable it reads.
 */
function locateEvidence(
  evidence: string,
  paragraphs: string[],
): { sentence: string; paragraph: string } | null {
  const needle = normalize(evidence);
  if (needle.length < 25) return null;
  for (const para of paragraphs) {
    const hay = normalize(para);
    const at = hay.toLowerCase().indexOf(needle.toLowerCase());
    if (at >= 0) return { sentence: hay.slice(at, at + needle.length), paragraph: hay };
  }
  return null;
}

/** Speech-act and stance verbs whose subject is a speaker rather than an actor. */
const ANNOUNCEMENT_MODALITY = /^(announced|planned|forecast)$/i;

const CONTROLLED = new Set(controlledFamilyIds());

/** Auxiliaries carry no action of their own and prove nothing on their own. */
const AUXILIARY = new Set(
  "is are was were be been being has have had do does did will would can could may might must to not".split(
    /\s+/,
  ),
);

/**
 * The verb the model reports must appear in the evidence. Every content word of
 * the reported predicate has to be there, so a paraphrase such as "curtailed"
 * standing in for "cut back" fails and the claim is dropped.
 */
function verbPresentInEvidence(predicate: string, haystack: string): boolean {
  const words = normalize(predicate)
    .toLowerCase()
    .replace(/[^a-z\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !AUXILIARY.has(w));
  if (!words.length) return false;
  return words.every((word) => haystack.includes(word));
}

/** Shorten to a length limit without ever cutting a word in half. */
function clip(text: string, limit: number): string {
  const value = text.replace(/\s+/g, " ").trim();
  if (value.length <= limit) return value;
  const cut = value.slice(0, limit);
  const boundary = cut.lastIndexOf(" ");
  return (boundary > 0 ? cut.slice(0, boundary) : cut).replace(/[\s,;:]+$/, "");
}

export function verifyLlmFact(
  raw: LlmAtomicFact,
  paragraphs: string[],
): VerifyResult {
  const located = locateEvidence(raw.evidence, paragraphs);
  if (!located) return { ok: false, reason: "evidence_not_in_source" };
  const { sentence, paragraph } = located;

  // Both sides are compared in the same normalised form; otherwise a curly
  // quote or an en dash in the article makes an accurate object look invented.
  const haystack = ` ${normalize(sentence).toLowerCase()} `;
  const grounded = (
    value: string,
    label: string,
    scope: string,
    allowDemonym = false,
  ): string | null => {
    const tokens = contentTokens(value);
    if (!tokens.length) return `${label}_empty`;
    for (const token of tokens) {
      if (scope.includes(token)) continue;
      // An article often names the actor only adjectivally — "Canadian
      // counter-tariffs", "Israeli settlements" — which is still that actor
      // being named, not one the model supplied.
      if (allowDemonym && token.length >= 6 && scope.includes(token.slice(0, 5))) continue;
      return `${label}_not_grounded:${token}`;
    }
    return null;
  };

  // An actor is routinely named once and then carried by "the tariffs" or "it"
  // through the rest of the paragraph, so the name is looked for across that
  // paragraph. Which noun governs the verb was already decided when the claim
  // was proposed; what is being checked here is that the article really names
  // this actor at this point, rather than the model supplying one.
  const subjectMiss = grounded(raw.subject, "subject", ` ${paragraph.toLowerCase()} `, true);
  if (subjectMiss) return { ok: false, reason: subjectMiss };
  // The claim content is held to the evidence sentence itself.
  const objectMiss = grounded(raw.object, "object", haystack);
  if (objectMiss) return { ok: false, reason: objectMiss };

  // The object must be the article's own phrase, not a tidied version of it.
  // Silent re-wording ("flights" becoming "flight") is how a claim starts
  // drifting from what the source actually said.
  if (!haystack.includes(normalize(raw.object).toLowerCase())) {
    return { ok: false, reason: "object_not_verbatim" };
  }

  // The predicate must land in the canonical vocabulary the equivalence and
  // role layers are built on, and that family must actually be present in the
  // evidence — not merely in the model's paraphrase of it.
  //
  // Canonicalising the action has two halves. Which family a surface verb
  // belongs to is a question about meaning, and enumerating every verb English
  // offers for "imposed" is hopeless — so the model may map it. Whether the
  // article actually says it is a question about text, and that stays
  // deterministic: the verb the model reports must be present in the evidence,
  // and the family it claims must not contradict what the wording plainly says.
  //
  // Some verbs only resolve with their object — "introduced" is a bill or a
  // tariff depending on what follows — so the object is offered as context, but
  // the verb must originate in the predicate field, never in a neighbouring
  // clause belonging to a different actor.
  const bare = matchPredicateFamily(raw.predicate);
  const withObject = bare || matchPredicateFamily(`${raw.predicate} ${raw.object}`);
  const enumerated =
    bare || (withObject && withObject.index <= raw.predicate.length ? withObject : null);

  const claimed = raw.family?.trim().toLowerCase();
  const controlled = claimed && CONTROLLED.has(claimed) ? claimed : null;

  let predicate: string;
  if (enumerated) {
    // Our own wording knowledge wins where we have it, and a mapping that
    // contradicts it is rejected rather than quietly preferred.
    if (controlled && familiesContradict(enumerated.id, controlled)) {
      return { ok: false, reason: `family_contradicts_surface:${enumerated.id}/${controlled}` };
    }
    if (!haystack.includes(enumerated.surface.toLowerCase())) {
      return { ok: false, reason: `predicate_absent_from_evidence:${enumerated.id}` };
    }
    predicate = enumerated.id;
  } else {
    if (!controlled) return { ok: false, reason: "predicate_outside_vocabulary" };
    // Unenumerated verb: the article must contain the verb the model reports,
    // so the action is proven present even though the mapping was not.
    if (!verbPresentInEvidence(raw.predicate, haystack)) {
      return { ok: false, reason: "predicate_absent_from_evidence:unenumerated" };
    }
    predicate = controlled;
  }

  // A qualifier the evidence does not carry is dropped, not fatal: the model
  // often reads an age or date from the next sentence, which makes that detail
  // unusable without making the claim itself wrong.
  const groundedQualifier = (value: string | null | undefined) =>
    value && contentTokens(value).every((t) => haystack.includes(t)) ? value : null;

  return {
    ok: true,
    fact: {
      subject: clip(normalize(raw.subject), 80),
      predicate,
      object: clip(normalize(raw.object), 56),
      sentence,
      date: groundedQualifier(raw.date),
      location: groundedQualifier(raw.location),
      quantity: groundedQualifier(raw.quantity),
      announced: ANNOUNCEMENT_MODALITY.test(raw.modality || ""),
      attributedTo: raw.attributedTo || null,
    },
  };
}
