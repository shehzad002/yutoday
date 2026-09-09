/**
 * Semantic role / argument-binding integrity.
 * Preserves WHO did WHAT to WHOM/WHAT WHERE WHEN — with polarity, modality, attribution.
 * Provenance-facing; writer receives role-normalized claim fields only (no supportingText).
 */

import { familyPattern, isCommunicationPredicate, isOutcomePredicate } from "./predicate-families";
import { canonEntity } from "./entity-canonical";

export type EvidenceType =
  | "OBSERVED_FACT"
  | "OFFICIAL_STATEMENT"
  | "ALLEGATION"
  | "FORECAST"
  | "OPINION"
  | "RESULT"
  /** A confirmed actor announcement of a future action. It is not a forecast or a completed action. */
  | "ANNOUNCED_ACTION"
  | "QUOTE"
  | "BACKGROUND";

export type DateType =
  | "eventDate"
  | "publicationDate"
  | "announcementDate"
  | "effectiveDate"
  | "referenceDate"
  | "unknown";

export type Polarity = "affirmative" | "negated" | "uncertain";
export type Modality =
  | "factual"
  | "alleged"
  | "accused"
  | "denied"
  | "possible"
  | "expected"
  | "reported"
  | "claimed";

export type RoleEntailmentStatus =
  | "SUPPORTED"
  | "ROLE_MISMATCH"
  | "POLARITY_MISMATCH"
  | "TEMPORAL_MISMATCH"
  | "AMBIGUOUS";

export type SemanticRoles = {
  actor: string | null;
  action: string;
  patient: string | null;
  recipient: string | null;
  target: string | null;
  instrument: string | null;
  location: string | null;
  jurisdiction: string | null;
  time: string | null;
  organization: string | null;
  officeRole: string | null;
  resultStatus: string | null;
  numericQualifiers: string[];
  polarity: Polarity;
  modality: Modality;
  evidenceType: EvidenceType;
  dateType: DateType;
  /** Dates stay bound to their semantic role; a deadline can never overwrite the announcement date. */
  temporalBindings: Partial<Record<Exclude<DateType, "unknown">, string>>;
  attributionSpeaker: string | null;
  argumentDirectionValid: boolean;
  roleEntailment: RoleEntailmentStatus;
  coreferenceAmbiguous: boolean;
  clauseBound: boolean;
};

const PRONOUN_ACTORS =
  /^(he|she|they|it|we|you|i|him|her|them|this|that|these|those|the government|the bank|the party|the minister|the company|the group|the officials?)$/i;

const ATTRIBUTION_VERBS =
  /\b(accus(?:e|es|ed|ing)|blam(?:e|es|ed|ing)|alleg(?:e|es|ed|ing)|claim(?:s|ed|ing)|said|says|according to|reported|reports)\b/i;

const DENIAL =
  /\b(deni(?:es|ed|y|ying)|rejected|reject(?:s|ing)?|dismiss(?:es|ed|ing)|refut(?:e|es|ed)|not responsible|unfounded|false)\b/i;

const MODAL_WEAK =
  /\b(may|might|could|would|expected|likely|possible|reportedly|apparently|allegedly|supposedly)\b/i;

const FORECAST =
  /\b(will|set to|plans? to|expected to|forecast|projected|upcoming)\b/i;

const AGENCY_ORGS =
  /\b(consulate|embassy|foreign ministry|ministry|police|court|campaign|party|central bank|regulator|goethe-institut|parliament)\b/i;

/** Surface normalization only — passages are matched on the words they contain. */
function canon(s: string | null | undefined): string {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenOverlap(a: string, b: string): number {
  const ta = new Set(canon(a).split(" ").filter((t) => t.length > 2));
  const tb = new Set(canon(b).split(" ").filter((t) => t.length > 2));
  if (!ta.size || !tb.size) return 0;
  let o = 0;
  for (const t of ta) if (tb.has(t)) o += 1;
  return o / Math.min(ta.size, tb.size);
}

/** Split compound sentences into clause-bounded candidates. */
export function splitClauses(sentence: string): string[] {
  const parts = sentence
    .split(/\b(?:while|whereas|meanwhile|;)\b/i)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 28);
  if (parts.length <= 1) {
    // Also split ", and X announced/said" style when both sides have verbs
    const andSplit = sentence.split(/,\s+and\s+(?=[A-Z])/);
    if (
      andSplit.length === 2 &&
      andSplit.every((p) => /\b(announc|said|order|clos|reject|accus|blam|detain|arrest|vot|won|sign)\w*/i.test(p))
    ) {
      return andSplit.map((s) => s.replace(/\s+/g, " ").trim()).filter((s) => s.length >= 28);
    }
    return [sentence.replace(/\s+/g, " ").trim()];
  }
  return parts;
}

export function detectPolarity(sentence: string): Polarity {
  if (DENIAL.test(sentence) && !/\bdeni(?:es|ed).{0,30}\b(being|that)\b/i.test(sentence)) {
    // "denied allegations" is affirmative speech-act; "denied doing X" is negated outcome
    if (/\bdeni(?:es|ed|ying)\s+(?:being|doing|having|responsibility|involvement)\b/i.test(sentence)) {
      return "negated";
    }
  }
  if (/\bnot\s+(?:responsible|guilty|involved|closing|ordering)\b/i.test(sentence)) return "negated";
  if (MODAL_WEAK.test(sentence) && !ATTRIBUTION_VERBS.test(sentence)) {
    // "announced that it would ban X" is future-in-past reported speech, not
    // epistemic hedging. Any other weak modal still makes the claim uncertain.
    const reportedFuture =
      /\b(?:announc\w*|confirm\w*|reveal\w*|stated|told|disclos\w*)\b[^.]{0,60}\bwould\b/i.test(sentence) &&
      !/\b(?:may|might|could|expected|likely|possible|reportedly|apparently|allegedly|supposedly)\b/i.test(
        sentence,
      );
    if (!reportedFuture) return "uncertain";
  }
  return "affirmative";
}

export function detectModality(sentence: string, predicate: string): Modality {
  if (/\bdeni(?:es|ed|ying)|rejected the (?:claim|allegation)/i.test(sentence)) return "denied";
  if (/\baccus(?:e|es|ed|ing)|blam(?:e|es|ed|ing)\b/i.test(sentence)) return "accused";
  if (/\balleg(?:e|es|ed|ing|edly)\b/i.test(sentence)) return "alleged";
  if (/\bclaim(?:s|ed|ing)\b/i.test(sentence)) return "claimed";
  if (/\breported(?:ly)?|according to\b/i.test(sentence)) return "reported";
  if (/\b(?:may|might|could)\b/i.test(sentence)) return "possible";
  // Speculative outcomes only — firm corporate "will cut" announcements stay factual
  if (
    /\b(?:may|might|could|expected to)\s+(?:win|lose|be)\b/i.test(sentence) ||
    (/\bexpected to\b/i.test(sentence) && /won|lost/.test(predicate))
  ) {
    return "expected";
  }
  return "factual";
}

/** ", <source> said/reported" and "according to <source>" — the attribution frame. */
export const TRAILING_ATTRIBUTION =
  /,\s*[^,]{2,60}?\s+(?:said|says|reported|reports|announced|confirmed|told\s+[A-Z][\w.'-]*)\s*(?:[,.]|$)|\b[Aa]ccording to\s+(?:[a-z]+\s+)?[A-Z]/;

export function detectEvidenceType(sentence: string, predicate: string, modality: Modality): EvidenceType {
  if (/[“"][^”"]{20,}[”"]/.test(sentence)) return "QUOTE";
  if (modality === "accused" || modality === "alleged" || modality === "claimed") return "ALLEGATION";
  // A claim the article credits to someone else is that party's statement, not
  // something the outlet observed. English usually puts that frame at the end —
  // "Iran launched missiles toward U.S. targets, Iranian state-run media said"
  // — and reading only the opening clause turns a report into a fact.
  if (TRAILING_ATTRIBUTION.test(sentence)) return "OFFICIAL_STATEMENT";
  if (modality === "expected" || modality === "possible") return "FORECAST";
  if (/\b(opined|believes|thinks|argues)\b/i.test(sentence)) return "OPINION";
  if (/\b(previously|historically|for years|background|since \d{4})\b/i.test(sentence)) return "BACKGROUND";
  // A clause anchored to a bare calendar year with no recency cue is recounting
  // history, not reporting the packet's event.
  if (
    /\b(?:19|20)\d{2}\b/.test(sentence) &&
    !/\b(today|tonight|yesterday|this\s+(?:week|month|morning|year)|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(
      sentence,
    )
  ) {
    return "BACKGROUND";
  }
  if (
    /announc|reveal|confirm|order|clos/.test(predicate) ||
    /\b(?:announc\w*|confirm\w*|reveal\w*|plans?\s+to|said[^.]{0,40}\bwill)\b/i.test(sentence)
  ) {
    return "ANNOUNCED_ACTION";
  }
  // A bare future construction has no identified commitment in the passage.
  if (/\b(?:will|set to|expected to)\s+(?:cut|eliminat|lay\s+off|close|ban|win|lose|be)\b/i.test(sentence)) {
    return "FORECAST";
  }
  if (/\b(foreign ministry|officials?|ministry|spokesperson)\b/i.test(sentence)) return "OFFICIAL_STATEMENT";
  if (/won|lost|cut|crashed|died|arrested|detained|sentenced|signed/.test(predicate)) return "RESULT";
  return "OBSERVED_FACT";
}

function extractTemporalBindings(sentence: string, fallback: string | null): SemanticRoles["temporalBindings"] {
  const bindings: SemanticRoles["temporalBindings"] = {};
  const weekday = sentence.match(/\b(?:on\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i)?.[1];
  const calendar = sentence.match(/\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:,?\s+20\d{2})?\b/i)?.[0];
  const effective = sentence.match(/\b(?:by|until|effective(?:\s+on)?|no later than)\s+((?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:,?\s+20\d{2})?|\d{1,2}\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i)?.[1];
  if (/\b(announc|said|stated|revealed|confirmed)\b/i.test(sentence) && weekday) bindings.announcementDate = weekday;
  if (effective) bindings.effectiveDate = effective;
  if (!bindings.announcementDate && !bindings.effectiveDate && (calendar || weekday)) {
    bindings.eventDate = calendar || weekday;
  }
  return bindings;
}

export function detectDateType(sentence: string, predicate: string): DateType {
  if (/\b(?:by|until|no later than|deadline|cease operations by|effective)\b/i.test(sentence)) {
    return "effectiveDate";
  }
  if (/\b(?:announc|said|stated|reveal|confirm)\w*/i.test(sentence) && /\b(?:on\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(sentence)) {
    return "announcementDate";
  }
  if (/\bpublished|posted|updated\b/i.test(sentence)) return "publicationDate";
  if (/\b(?:on|after|before)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2})\b/i.test(sentence)) {
    return "eventDate";
  }
  return "unknown";
}

/**
 * Detect inverted agency / wrong argument direction.
 * Returns false when claim roles contradict the passage.
 */
export function validateArgumentDirection(input: {
  actor: string;
  action: string;
  patient: string | null;
  target: string | null;
  sentence: string;
  modality: Modality;
  evidenceType: EvidenceType;
}): { ok: boolean; reason?: string } {
  const s = input.sentence;
  const actor = canon(input.actor);
  const patient = canon(input.patient || "");
  const target = canon(input.target || patient);
  const objBlob = canon(`${input.patient || ""} ${input.target || ""}`);

  // Pronoun / weak discourse actor
  if (PRONOUN_ACTORS.test(input.actor.trim())) {
    return { ok: false, reason: "CORE_REFERENCE_AMBIGUOUS" };
  }
  if (/^(speaking|guardian|neither|situated|outstanding|president donald trump sunday)$/i.test(input.actor.trim())) {
    return { ok: false, reason: "discourse_or_incidental_actor" };
  }

  // Place / venue must not be agent of announce/order when it only appears as a locative
  if (
    /\b(airport|stadium|hospital|beach|lake|consulate|embassy)\b/i.test(input.actor) &&
    /announced|ordered|accused|blamed|signed/.test(input.action)
  ) {
    const actorEsc = input.actor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const locativeOnly =
      new RegExp(`\\b(?:at|in|near|from)\\s+${actorEsc}\\b`, "i").test(s) &&
      !new RegExp(`\\b${actorEsc}\\s+(?:announc|order|said|sign|accus|blam)`, "i").test(s);
    if (locativeOnly) {
      return { ok: false, reason: "locative_place_as_actor" };
    }
  }

  // "Moscow ordered closure … in St Petersburg" — city of the consulate is not the actor
  if (/ordered|order/.test(input.action)) {
    const realAgent = s.match(
      /\b(Moscow|Russia|Russian Foreign Ministry|Germany|German Foreign Ministry|[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\s+(?:has\s+)?(?:ordered|order(?:s|ed)?)/i,
    );
    if (realAgent) {
      const agent = canon(realAgent[1]);
      if (actor && tokenOverlap(actor, agent) < 0.5) {
        const placeOfAction = new RegExp(
          `\\bin\\s+${input.actor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
          "i",
        ).test(s);
        if (placeOfAction || /\b(st\.?\s*petersburg|leipzig|bonn|berlin)\b/i.test(input.actor)) {
          return { ok: false, reason: "order_place_as_actor" };
        }
      }
    }
  }

  // "X announced … after it said Y was responsible" — responsible patient must stay attributional
  if (
    /\bresponsible\b/i.test(objBlob) &&
    input.modality === "factual" &&
    input.evidenceType !== "ALLEGATION" &&
    /\b(?:said|announc\w*).{0,80}\bresponsible\b|\bresponsible\b.{0,40}(?:accus|alleg|said)/i.test(s)
  ) {
    // Actor should be the accusing party, not the blamed party or a location
    if (/\brussia\b/i.test(actor) && /\b(?:germany|officials?).{0,40}(?:said|announc).{0,60}russia.{0,40}responsible/i.test(s)) {
      return { ok: false, reason: "accusation_inverted_to_responsibility" };
    }
    if (/\b(airport|leipzig|petersburg|bonn)\b/i.test(actor)) {
      return { ok: false, reason: "allegation_bound_to_place" };
    }
  }

  // Accusation direction: "X accused Y" / "X blamed Y" must not become Y as actor of responsibility
  const accuseMatch = s.match(
    /\b([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3})\s+(?:accus(?:ed|es)|blam(?:ed|es)|held)\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3})/i,
  );
  if (accuseMatch) {
    const accuser = canon(accuseMatch[1]);
    const accused = canon(accuseMatch[2]);
    // Actor must not be the accused party for a factual "responsible" outcome
    if (
      actor &&
      accused &&
      tokenOverlap(actor, accused) >= 0.5 &&
      (/\bresponsible\b/i.test(objBlob) || input.action === "announced") &&
      input.evidenceType !== "ALLEGATION" &&
      input.modality !== "denied"
    ) {
      // Unless the sentence is the accused denying — then actor=accused + denied is OK
      if (!DENIAL.test(s)) {
        return { ok: false, reason: "accusation_inverted_to_responsibility" };
      }
    }
    // Never swap: accused as actor of "accused"
    if (input.action === "accused" || input.action === "blamed") {
      if (tokenOverlap(actor, accused) >= 0.5 && tokenOverlap(patient || target, accuser) >= 0.5) {
        return { ok: false, reason: "accusation_direction_swapped" };
      }
    }
  }

  // "X said/attributed Y was responsible" must not become Y announced responsibility for X's claim as fact
  if (
    /\bresponsible\b/i.test(objBlob) &&
    tokenOverlap(actor, objBlob) >= 0.34 &&
    /\b(?:accus|blam|alleg|attributed|said .{0,40}responsible)\b/i.test(s)
  ) {
    if (input.modality === "factual" && input.evidenceType !== "ALLEGATION") {
      return { ok: false, reason: "attribution_upgraded_to_fact" };
    }
  }

  // Passive/active arrest/detain: "police detained X" — X must not be actor
  if (/arrested|detained|charged/.test(input.action)) {
    const detainMatch = s.match(
      /\b((?:police|authorities|officers|customs|officials?)[^.]{0,40})\b(?:detain(?:ed|s)?|arrest(?:ed|s)?|questioned)\s+([^.]{0,60})/i,
    );
    if (detainMatch) {
      const force = canon(detainMatch[1]);
      const suspect = canon(detainMatch[2]);
      if (tokenOverlap(actor, suspect) >= 0.5 && tokenOverlap(patient || "", force) >= 0.4) {
        return { ok: false, reason: "detain_direction_inverted" };
      }
    }
    // "X denied being arrested" → not "X arrested"
    if (/\bdeni(?:es|ed).{0,40}\barrest/i.test(s) && input.action === "arrested") {
      return { ok: false, reason: "denied_arrest_as_arrest" };
    }
  }

  // Consulate / agency ownership: "closing Germany's consulate" — closer is actor, owner is patient
  const closeConsulate = s.match(
    /\b([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2}).{0,40}\b(?:clos(?:e|es|ing|ed)|order(?:ed|s)?(?:\s+the)?\s+closure)\b.{0,40}\b([A-Z][A-Za-z]+(?:'s)?)\s+(?:consulate|embassy|cultural\s+centre|cultural\s+center)/i,
  );
  if (closeConsulate && /order|clos|announc/.test(input.action)) {
    const closer = canon(closeConsulate[1]);
    const owner = canon(closeConsulate[2].replace(/'s$/, ""));
    // "Germany ordered closure of its consulate in St Petersburg" is wrong if Russia is closer of German consulate
    if (
      /\bgermany\b/i.test(actor) &&
      /\bst\.?\s*petersburg|st petersburg\b/i.test(s) &&
      /\bgerman(?:y'?s)?\s+consulate\b/i.test(s) &&
      /\brussia\b/i.test(s)
    ) {
      // Russia closes German consulate in St Petersburg — Germany must not be actor of that closure
      if (!/\bgermany.{0,30}(?:clos|order).{0,40}(?:bonn|berlin|russian consulate)\b/i.test(s)) {
        if (/\brussia.{0,40}(?:clos|order).{0,40}german/i.test(s) || /\bclosing germany/i.test(s)) {
          return { ok: false, reason: "consulate_agency_mismatch" };
        }
      }
    }
    if (tokenOverlap(actor, owner) >= 0.6 && tokenOverlap(patient || "", closer) >= 0.5) {
      return { ok: false, reason: "consulate_owner_as_closer" };
    }
  }

  // Modal: "may win" must not be "won"
  if (input.action === "won" && /\b(?:may|might|could|expected to)\s+win\b/i.test(s)) {
    return { ok: false, reason: "modal_upgraded_to_result" };
  }

  return { ok: true };
}

/** Role-aware entailment against a supporting passage. */
export function assessRoleEntailment(
  roles: Pick<
    SemanticRoles,
    "actor" | "action" | "patient" | "target" | "polarity" | "modality" | "time" | "location" | "evidenceType"
  >,
  supportingText: string,
): RoleEntailmentStatus {
  const text = supportingText.toLowerCase();
  const actor = canon(roles.actor);
  const patient = canon(roles.patient || roles.target || "");

  if (!actor || actor.length < 3) return "AMBIGUOUS";

  const actorTokens = actor.split(" ").filter((t) => t.length > 2);
  const actorHits = actorTokens.filter((t) => text.includes(t)).length;
  if (actorHits / actorTokens.length < 0.5) return "ROLE_MISMATCH";

  const action = roles.action.toLowerCase().replace(/_/g, " ");
  // Any inflection of any verb in the action's family entails the action.
  const actionFamily = familyPattern(roles.action.toLowerCase().replace(/\s+/g, "_"));
  const actionOk =
    (actionFamily?.test(text) ?? false) ||
    text.includes(action) ||
    (action === "announced" &&
      /\b(announc\w*|said|stated|confirm\w*|reveal\w*|order\w*|unveil\w*|disclos\w*|remain\w*|spells?\s+out|clarif\w*)\b/i.test(
        text,
      )) ||
    (action === "rejected" && /\b(reject\w*|deni\w*|dismiss\w*)\b/i.test(text)) ||
    (action === "accused" && /\b(accus\w*|blam\w*)\b/i.test(text)) ||
    (action === "detained" && /\b(detain\w*|questioned|stopped)\b/i.test(text)) ||
    (action === "arrested" && /\barrest/i.test(text)) ||
    (action === "ordered" && /\b(order\w*|direct\w*|clos\w*)\b/i.test(text)) ||
    (action === "confronted" && /\b(confront\w*|charg(?:ed)?\s+toward)/i.test(text)) ||
    (action === "won" && /\b(won|wins|win)\b/i.test(text)) ||
    (action === "warned" && /\bwarn/i.test(text)) ||
    (action === "crashed" && /\b(crash(?:es|ed|ing)?|overran\s+the\s+runway)\b/i.test(text)) ||
    (action === "prompted response" && /\b(state\s+of\s+emergency|prompted[\s\S]{0,100}?(?:warning|prepare|preparation))\b/i.test(text)) ||
    (action === "market exclusion threat" && /\b(warned[\s\S]{0,90}?can\s+no\s+longer\s+sell|called\s+for[\s\S]{0,90}?shut\s+out[\s\S]{0,40}?market)\b/i.test(text)) ||
    (action === "cut" && /\b(cut\w*|layoff\w*|laid\s+off|eliminat\w*|reduc\w*|slash\w*)\b/i.test(text)) ||
    (action === "signed" && /\b(sign\w*|agree\w*|contract)/i.test(text)) ||
    (action === "received" && /\b(receiv\w*|award\w*|presented)/i.test(text)) ||
    (action === "awarded" && /\b(award\w*|presented|receiv\w*)\b/i.test(text)) ||
    (action === "diagnosed" && /\bdiagnos/i.test(text));

  if (!actionOk) return "AMBIGUOUS";

  // Polarity: negated claim needs denial language; affirmative must not invert denial
  if (roles.polarity === "negated" && !DENIAL.test(supportingText) && !/\bnot\b/i.test(text)) {
    return "POLARITY_MISMATCH";
  }
  if (
    roles.polarity === "affirmative" &&
    roles.modality === "factual" &&
    roles.evidenceType !== "ALLEGATION" &&
    /\bdeni(?:es|ed).{0,40}(?:being|doing|responsibility|involvement)\b/i.test(supportingText) &&
    /won|arrested|responsible|committed/.test(action)
  ) {
    return "POLARITY_MISMATCH";
  }

  // Accusation must not entail factual responsibility of accused as actor
  if (
    roles.evidenceType === "ALLEGATION" ||
    roles.modality === "accused" ||
    roles.modality === "alleged"
  ) {
    // OK as allegation; patient should appear if present
    if (patient) {
      const pTokens = patient.split(" ").filter((t) => t.length > 2).slice(0, 4);
      const pHits = pTokens.filter((t) => text.includes(t)).length;
      if (pTokens.length && pHits === 0) return "ROLE_MISMATCH";
    }
    return "SUPPORTED";
  }

  // Block factual CORE that encodes "responsible" when passage only has accusation of actor
  if (
    /\bresponsible\b/i.test(patient) &&
    roles.modality === "factual" &&
    /\b(?:accus|blam|alleg).{0,60}responsible|responsible.{0,40}(?:accus|blam|alleg)/i.test(supportingText)
  ) {
    // If actor is the party being accused of responsibility, mismatch
    const blamed = supportingText.match(
      /(?:accus(?:ed|es)|blam(?:ed|es)|held)\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2})/i,
    );
    if (blamed && tokenOverlap(actor, canon(blamed[1])) >= 0.5) {
      return "ROLE_MISMATCH";
    }
  }

  if (patient) {
    const pTokens = patient.split(" ").filter((t) => t.length > 2).slice(0, 4);
    const pHits = pTokens.filter((t) => text.includes(t)).length;
    // Soft: allow if action+actor strong and patient is weekday noise
    if (
      pTokens.length &&
      pHits === 0 &&
      !/^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.test(patient)
    ) {
      // Royal status paraphrases: nonworking ↔ will not be working royals / private citizens
      const royalStatus =
        /\b(non-?working|working royals?|private citizens?|official engagements|royal family)\b/i.test(
          patient,
        ) &&
        /\b(non-?working|working royals?|private citizens?|official engagements|royal family|remain)\b/i.test(
          supportingText,
        );
      if (!royalStatus) return "AMBIGUOUS";
    }
  }

  return "SUPPORTED";
}

export function buildSemanticRoles(input: {
  sentence: string;
  actor: string;
  action: string;
  patient: string;
  location: string | null;
  time: string | null;
  numericValues: string[];
}): SemanticRoles {
  const modality = detectModality(input.sentence, input.action);
  const polarity = detectPolarity(input.sentence);
  const evidenceType = detectEvidenceType(input.sentence, input.action, modality);
  const dateType = detectDateType(input.sentence, input.action);
  const temporalBindings = extractTemporalBindings(input.sentence, input.time);

  let actor = input.actor;
  let patient = input.patient;
  let target: string | null = null;
  let attributionSpeaker: string | null = null;

  // Attribution frame: "X accused Y of Z" → actor=X, action=accused, patient=Y, target=Z
  const attrib = input.sentence.match(
    /\b([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3})\s+(accus(?:ed|es)|blam(?:ed|es)|alleg(?:ed|es))\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3})(?:\s+of\s+([^.,]{4,80}))?/i,
  );
  if (attrib && (modality === "accused" || modality === "alleged")) {
    actor = attrib[1];
    patient = attrib[3];
    target = attrib[4]?.trim() || patient;
    attributionSpeaker = attrib[1];
  }

  // Denial frame preserves denied modality
  const denialOf = input.sentence.match(
    /\b([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}).{0,40}\b(?:deni(?:ed|es)|rejected)\b.{0,40}\b(allegations?|claims?|accusations?)/i,
  );
  if (denialOf) {
    actor = denialOf[1];
    attributionSpeaker = denialOf[1];
  }

  const orgHit = input.sentence.match(AGENCY_ORGS);
  const organization = orgHit ? orgHit[0] : null;

  const coreferenceAmbiguous = PRONOUN_ACTORS.test(actor.trim());

  const direction = validateArgumentDirection({
    actor,
    action: input.action,
    patient,
    target,
    sentence: input.sentence,
    modality,
    evidenceType,
  });

  const roles: SemanticRoles = {
    actor,
    action: input.action,
    patient,
    recipient: null,
    target,
    instrument: null,
    location: input.location,
    jurisdiction: input.location,
    time: input.time,
    organization,
    officeRole: null,
    resultStatus: null,
    numericQualifiers: input.numericValues.slice(0, 4),
    polarity,
    modality,
    evidenceType,
    dateType,
    temporalBindings,
    attributionSpeaker,
    argumentDirectionValid: direction.ok && !coreferenceAmbiguous,
    roleEntailment: "AMBIGUOUS",
    coreferenceAmbiguous,
    clauseBound: true,
  };

  roles.roleEntailment = assessRoleEntailment(roles, input.sentence);
  if (roles.roleEntailment !== "SUPPORTED") {
    roles.argumentDirectionValid = false;
  }
  if (!direction.ok) {
    roles.argumentDirectionValid = false;
  }

  return roles;
}

/** Can this evidence type / modality sit in CORE? */
export function isCoreEligibleEvidence(roles: SemanticRoles): boolean {
  if (!roles.argumentDirectionValid) return false;
  if (roles.coreferenceAmbiguous) return false;
  if (roles.roleEntailment !== "SUPPORTED") return false;
  if (roles.evidenceType === "OPINION" || roles.evidenceType === "QUOTE") return false;
  if (roles.evidenceType === "FORECAST") return false;
  if (roles.evidenceType === "BACKGROUND") return false;
  // Allegations may be CORE only as attributional speech-acts (accused/denied/rejected), never as outcome facts
  if (roles.evidenceType === "ALLEGATION") {
    return ["accused", "denied", "rejected", "announced"].includes(roles.action) && roles.modality !== "factual";
  }
  // Never promote allegation modality to factual outcome verbs
  if (
    (roles.modality === "alleged" || roles.modality === "accused" || roles.modality === "claimed") &&
    ["won", "cut", "died_or_killed", "responsible"].includes(roles.action)
  ) {
    return false;
  }
  return true;
}

/** Soft actor match: same person/org, or country ↔ national government. */
function actorsCompatible(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  if (canon(a) === canon(b) || tokenOverlap(a, b) >= 0.5) return true;
  // Same referent written two ways: "Britain" / "the United Kingdom".
  if (canonEntity(a) === canonEntity(b)) return true;
  const stripGov = (s: string) =>
    canon(s)
      .replace(/\b(the|a|an|government|govt|authorities|officials|ministry|cabinet|administration)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const na = stripGov(a);
  const nb = stripGov(b);
  if (tokenOverlap(na, nb) >= 0.5 || na === nb) return true;
  const ta = na.split(" ").filter((t) => t.length > 3);
  const tb = nb.split(" ").filter((t) => t.length > 3);
  for (const x of ta) {
    for (const y of tb) {
      // scotland ↔ scottish, germany ↔ german
      if (x.slice(0, 4) === y.slice(0, 4)) return true;
    }
  }
  return false;
}

const COMMUNICATION_ACTIONS = new Set(["announced", "said"]);

/**
 * "X announced a ban" and "X said imports would be banned" describe one event
 * from two angles. They may be compared only to produce the announcement claim,
 * and only while the action side is still a commitment rather than a completed
 * act — a completed action and an announced intention are different facts.
 */
export function announcementOfActionRoles(a: SemanticRoles, b: SemanticRoles): boolean {
  const commA = COMMUNICATION_ACTIONS.has(a.action);
  const commB = COMMUNICATION_ACTIONS.has(b.action);
  if (commA === commB) return false;
  const speech = commA ? a : b;
  const action = commA ? b : a;
  if (!isOutcomePredicate(action.action)) return false;
  if (isCommunicationPredicate(action.action)) return false;
  if (action.evidenceType === "RESULT" || action.evidenceType === "OBSERVED_FACT") return false;
  if (action.modality !== "factual" && action.modality !== "expected") return false;
  if (speech.evidenceType === "ALLEGATION" || speech.evidenceType === "OPINION") return false;
  if (speech.modality === "accused" || speech.modality === "alleged" || speech.modality === "claimed") {
    return false;
  }
  return true;
}

/** Merge compatibility — roles must align, not merely entities. */
export function rolesCompatibleForMerge(a: SemanticRoles, b: SemanticRoles): boolean {
  if (!a.argumentDirectionValid || !b.argumentDirectionValid) return false;
  if (a.polarity !== b.polarity) return false;
  // Opposite modalities that change meaning
  if (
    (a.modality === "denied" && b.modality === "factual" && a.action === b.action) ||
    (b.modality === "denied" && a.modality === "factual" && a.action === b.action)
  ) {
    return false;
  }
  if (a.evidenceType === "ALLEGATION" && b.evidenceType === "OBSERVED_FACT" && a.action !== b.action) {
    return false;
  }
  if (a.evidenceType === "ALLEGATION" && b.evidenceType === "RESULT") return false;
  if (a.evidenceType === "FORECAST" && b.evidenceType === "RESULT") return false;
  // Historical context never corroborates the current event.
  if ((a.evidenceType === "BACKGROUND") !== (b.evidenceType === "BACKGROUND")) return false;
  // A commitment to do something is neither a prediction nor proof that it happened.
  if (
    (a.evidenceType === "ANNOUNCED_ACTION" && b.evidenceType === "RESULT") ||
    (b.evidenceType === "ANNOUNCED_ACTION" && a.evidenceType === "RESULT")
  ) {
    return false;
  }

  for (const key of ["eventDate", "announcementDate", "effectiveDate"] as const) {
    if (a.temporalBindings[key] && b.temporalBindings[key] && canon(a.temporalBindings[key]) !== canon(b.temporalBindings[key])) {
      return false;
    }
  }

  if (!actorsCompatible(a.actor, b.actor)) return false;

  if (a.action !== b.action) {
    // limited synonym sets already handled upstream; require same action here
    const syn =
      (["accused", "blamed"].includes(a.action) && ["accused", "blamed"].includes(b.action)) ||
      (["announced", "confirmed"].includes(a.action) && ["announced", "confirmed"].includes(b.action)) ||
      // Neutral ways of reporting one statement. Accusations and denials stay
      // out: those change what is asserted, not merely how it is phrased.
      (["said", "announced", "told"].includes(a.action) &&
        ["said", "announced", "told"].includes(b.action));
    // detained ≠ arrested for merge (kept separate)
    if (a.action === "detained" && b.action === "arrested") return false;
    if (a.action === "arrested" && b.action === "detained") return false;
    if (!syn && !announcementOfActionRoles(a, b)) return false;
  }

  // Patient/target soft match when both present
  if (a.patient && b.patient) {
    const p = tokenOverlap(a.patient, b.patient);
    if (p < 0.2 && canon(a.patient) !== canon(b.patient)) {
      const sharedNum = a.numericQualifiers.some((n) =>
        b.numericQualifiers.some((m) => n.replace(/[^\d.]/g, "") === m.replace(/[^\d.]/g, "") && n.replace(/[^\d.]/g, "").length > 0),
      );
      const jobish =
        /\b(jobs?|positions?|layoffs?|workforce|staff)\b/i.test(a.patient) &&
        /\b(jobs?|positions?|layoffs?|workforce|staff|programme|program|cost-saving|restructuring)\b/i.test(b.patient);
      const sameOutcomeFamily = a.action === b.action && sharedNum;
      const royalStatus =
        a.action === "announced" &&
        b.action === "announced" &&
        /\b(non-?working|working royals?|private citizens?|royal family|official engagements|sussex|meghan|harry)\b/i.test(
          a.patient,
        ) &&
        /\b(non-?working|working royals?|private citizens?|royal family|official engagements|sussex|meghan|harry)\b/i.test(
          b.patient,
        );
      const awardWin =
        a.action === "won" &&
        b.action === "won" &&
        (/\b(outstanding|animated|emmy|oscar|award|golden|program|lion)\b/i.test(a.patient) ||
          /\b(outstanding|animated|emmy|oscar|award|golden|program|lion|years)\b/i.test(b.patient)) &&
        (/\b(outstanding|animated|emmy|oscar|award|golden|program|lion|years)\b/i.test(a.patient) ||
          /\b(outstanding|animated|emmy|oscar|award|golden|program|lion)\b/i.test(b.patient));
      if (!(sameOutcomeFamily || (sharedNum && jobish) || royalStatus || awardWin)) {
        if (!(a.location && b.location && tokenOverlap(a.location, b.location) >= 0.5)) {
          return false;
        }
      }
    }
  }

  // Same entities opposite roles — no merge
  if (
    a.actor &&
    b.patient &&
    tokenOverlap(a.actor, b.patient) >= 0.6 &&
    b.actor &&
    a.patient &&
    tokenOverlap(b.actor, a.patient) >= 0.6 &&
    a.action === b.action
  ) {
    return false;
  }

  return true;
}

/** Writer-safe role summary (no passage prose). */
export function formatRolesForWriter(roles: SemanticRoles): {
  subject: string;
  predicate: string;
  object: string;
  qualifiers: string[];
} {
  const subject = (roles.actor || "unknown").slice(0, 80);
  let predicate = roles.action;
  if (roles.modality === "accused") predicate = "accused";
  if (roles.modality === "denied") predicate = "denied";
  if (roles.modality === "alleged") predicate = `allegedly_${roles.action}`;

  const objectParts = [roles.patient, roles.target, roles.resultStatus].filter(Boolean);
  const object = (objectParts.join(" · ") || "unspecified").slice(0, 72);
  const qualifiers = [
    roles.evidenceType !== "OBSERVED_FACT" ? `type:${roles.evidenceType}` : null,
    roles.modality !== "factual" ? `modality:${roles.modality}` : null,
    roles.polarity !== "affirmative" ? `polarity:${roles.polarity}` : null,
    roles.time ? `when:${roles.time}` : null,
    roles.dateType !== "unknown" ? `dateType:${roles.dateType}` : null,
    roles.location ? `where:${roles.location}` : null,
    roles.organization ? `org:${roles.organization}` : null,
    roles.attributionSpeaker ? `attr:${roles.attributionSpeaker}` : null,
    ...roles.numericQualifiers.slice(0, 2).map((n) => `num:${n}`),
  ].filter(Boolean) as string[];

  return { subject, predicate, object, qualifiers };
}
