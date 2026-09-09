/**
 * Same-event identity: event spine + pair confidence.
 * Topic similarity alone is never enough to merge sources.
 */

export type EventType =
  | "sport"
  | "election"
  | "court"
  | "crime"
  | "business"
  | "politics"
  | "science"
  | "other";

export type EventSpine = {
  eventType: EventType;
  /** False when the markers were too thin or too evenly split to trust. */
  eventTypeSettled: boolean;
  primaryEntities: string[];
  secondaryEntities: string[];
  action: string | null;
  object: string | null;
  location: string | null;
  jurisdiction: string | null;
  competitionOrInstitution: string | null;
  eventDate: string | null;
  resultOrStatus: string | null;
  signature: string;
  distinctiveTokens: string[];
};

export type SameEventAssessment = {
  same_event_confidence: number;
  same_event_evidence: string[];
  same_event_conflicts: string[];
  ok: boolean;
  reason: string;
  pairKind?: "vs_cluster" | "vs_anchor";
  titleA?: string;
  titleB?: string;
};

const STOP = new Set(
  `a an the and or but if as at by for from in into of on onto to with without within
   is are was were be been being has have had do does did will would can could should may might
   that this these those it its they them their he she his her we our you your
   said says saying according reported reports report told after before during amid
   also more most some any all not no yes just only even still already then than
   about over under between among against while when where which who whom whose what
   there here such other another same different new old first second last next
   news live update updates latest breaking exclusive`.split(/\s+/),
);

/** Outcome / directional verbs that must agree across sources and titles. */
export const HIGH_RISK_OUTCOME_VERBS: { re: RegExp; key: string; opposite?: string }[] = [
  { re: /\b(wins?|won|victor(?:y|ious)|elected|triumphs?)\b/i, key: "won", opposite: "lost" },
  // "defeat/defeated" is a win for the subject — do NOT treat as "lost"
  { re: /\b(loses?|lost|falls?\s+behind|beaten\s+by)\b/i, key: "lost", opposite: "won" },
  { re: /\b(beats?|defeats?|defeated|dominate[ds]?)\b/i, key: "defeated", opposite: "lost" },
  { re: /\b(dies?|died|dead|kills?|killed|murder(?:ed|s|ing)?|fatal)\b/i, key: "died_or_killed" },
  { re: /\b(charges?|charged)\b/i, key: "charged", opposite: "acquitted" },
  { re: /\b(convict(?:s|ed|ion)?)\b/i, key: "convicted", opposite: "acquitted" },
  { re: /\b(acquits?|acquitted)\b/i, key: "acquitted", opposite: "convicted" },
  { re: /\b(approves?|approved|passes?|passed)\b/i, key: "approved", opposite: "rejected" },
  { re: /\b(rejects?|rejected|blocks?|blocked|vetoes?)\b/i, key: "rejected", opposite: "approved" },
  { re: /\b(bans?|banned)\b/i, key: "banned", opposite: "allows" },
  { re: /\b(allows?|allowed|permits?|permitted)\b/i, key: "allows", opposite: "banned" },
  { re: /\b(signs?|signed)\b/i, key: "signed", opposite: "considering" },
  { re: /\b(fires?|fired|sacks?|sacked|dismissed)\b/i, key: "fired" },
  { re: /\b(resigns?|resigned)\b/i, key: "resigned" },
  { re: /\b(launches?|launched|unveils?|unveiled)\b/i, key: "launched", opposite: "plans" },
  { re: /\b(cancels?|cancelled|canceled)\b/i, key: "cancelled" },
  { re: /\b(closes?|closed|shut(?:s|ting)?\s+down)\b/i, key: "closed", opposite: "opened" },
  // Avoid bare "open/opened" — too common in sports ("season opened") and soft news
  { re: /\b(opens?\s+(?:a |an |the )?(?:store|factory|plant|office|investigation|inquiry)|officially\s+opened)\b/i, key: "opened", opposite: "closed" },
  { re: /\b(raises?|raised|hikes?|hiked|surges?|surged)\b/i, key: "raised", opposite: "cuts" },
  { re: /\b(cuts?|cut|slashes?|slashed|reduces?|reduced)\b/i, key: "cuts", opposite: "raised" },
  { re: /\b(pleads?\s+guilty|pleaded\s+guilty|guilty\s+plea)\b/i, key: "pleaded_guilty" },
  { re: /\b(plans?\s+to|considering|expected\s+to)\b/i, key: "plans" },
];

/** Event types that are compatible (not a hard mismatch). */
const COMPATIBLE_TYPES: Record<string, string[]> = {
  crime: ["crime", "court"],
  court: ["court", "crime", "politics"],
  election: ["election", "politics"],
  politics: ["politics", "election", "business"],
  business: ["business", "politics"],
  sport: ["sport"],
  science: ["science"],
  other: ["other", "crime", "court", "politics", "business", "sport", "science", "election"],
};

const COMPETITION =
  /\b(premier league|champions league|europa league|conference league|wsl|women'?s super league|formula\s*1|f1|grand prix|nfl|nba|mlb|nhl|afl|nrl|uefa|fa cup|world cup|euros)\b/i;

const INSTITUTION =
  /\b(nhs|parliament|congress|white house|supreme court|federal reserve|scottish government|labour|green party|tories|conservatives)\b/i;

/** Strict floor for accepting a second source into the same research packet. */
export const SAME_EVENT_CONFIDENCE_THRESHOLD = 0.72;

function normToken(w: string) {
  return w.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map(normToken)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

function extractProperNames(text: string): string[] {
  const TITLE_VERBS =
    /^(Says?|Claims?|Reveals?|Announces?|Confirms?|Hopes?|Hoping|Has|Have|Had|Been|Being|Will|Would|Can|Could|May|Might|Must|Does|Did|Doing|Gets?|Got|Getting|Picked|Cast|Backs?|Wants?|Shows?|Showed)$/i;
  return (text.match(/\b[A-Z][A-Za-z0-9&.'-]{1,}(?:\s+[A-Z][A-Za-z0-9&.'-]{1,}){0,3}\b/g) || [])
    .filter(
      (x) =>
        !/^(The|A|An|And|For|With|From|After|Before|According|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Labor Day|Christmas|Black Friday|New Year)$/i.test(
          x,
        ),
    )
    .map((x) =>
      x
        .split(/\s+/)
        .filter((w) => !TITLE_VERBS.test(w))
        .join(" ")
        .trim(),
    )
    .filter((x) => x.length >= 3 && x.length <= 48)
    .filter((x) => x.split(/\s+/).length <= 4)
    .filter((x) => /[a-z]/.test(x) || x.split(/\s+/).length >= 2); // drop ALL-CAPS noise / single Title verbs leftovers
}

function extractDate(text: string): string | null {
  const m =
    text.match(/\b20\d{2}-\d{2}-\d{2}\b/) ||
    text.match(/\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:,\s*20\d{2})?\b/i) ||
    text.match(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:,\s*20\d{2})?\b/i) ||
    text.match(/\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
  return m ? m[0].replace(/\s+/g, " ").toLowerCase() : null;
}

function extractLocation(text: string): string | null {
  const m = text.match(
    /\b(?:in|at|near|from)\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3})\b/,
  );
  if (m) return m[1];
  const places =
    text.match(
      /\b(Melbourne|Sydney|London|Manchester|Liverpool|Glasgow|Edinburgh|Toronto|Montreal|Vancouver|Ottawa|Washington|New York|Monza|Monaco|Holborn|St Pancras|Scotland|Canada|Australia|England|Wales)\b/i,
    );
  return places ? places[0] : null;
}

/**
 * Marker words per event type. A type is chosen by weight of evidence rather
 * than by first match, because two renderings of one story rarely contain the
 * same incidental words: a cricket business story that mentions a board vote
 * was typed "election", and one copy of a shooting report was typed "politics"
 * purely because the sentence containing "police" fell outside the excerpt.
 * A wrong type became a type_mismatch conflict that suppressed the pair score,
 * so a single stray word could sink two sources reporting the same event.
 */
const TYPE_MARKERS: { type: EventType; re: RegExp }[] = [
  { type: "sport", re: /\b(match|fixture|score[ds]?|goals?|grand prix|kick-?off|innings|wickets?|season|squad|coach|striker|tournament|semi-?final|quarter-?final)\b/gi },
  { type: "election", re: /\b(election|byelection|by-election|ballot|constituency|candidates?|polling|electorate|seats?\s+in\s+parliament)\b/gi },
  { type: "court", re: /\b(court|judge|trial|lawsuit|plea|sentenc\w*|prosecutors?|defendants?|jury|verdict|appeal)\b/gi },
  { type: "crime", re: /\b(murder\w*|killing|police|arrested?|charged|crime|victims?|suspects?|shooting|assault)\b/gi },
  { type: "business", re: /\b(company|companies|merger|acquisition|earnings|tariffs?|stock|shares|revenue|investors?|investment|profits?|takeover)\b/gi },
  { type: "politics", re: /\b(government|ministers?|parliament|policy|senate|congress|president|prime\s+minister|sanctions?|diplomat\w*)\b/gi },
  { type: "science", re: /\b(researchers?|study|studies|scientists?|climate|patients?|vaccine|emissions|species|hurricane|earthquake|wildfire)\b/gi },
];

const HINT_TYPES: { type: EventType; re: RegExp }[] = [
  { type: "sport", re: /sport/i },
  { type: "business", re: /business|econom/i },
  { type: "politics", re: /politic|world/i },
  { type: "science", re: /science|health|climate|weather/i },
  { type: "crime", re: /crime/i },
];

/**
 * How many distinct marker words each type found, so a type backed by one
 * passing mention never outranks the subject of the story.
 */
function scoreEventTypes(text: string, categoryHint?: string): Map<EventType, number> {
  const scores = new Map<EventType, number>();
  for (const { type, re } of TYPE_MARKERS) {
    const hits = new Set((text.match(re) || []).map((m) => m.toLowerCase()));
    if (hits.size) scores.set(type, hits.size);
  }
  // A named competition settles the type on its own. It also switches on the
  // check that two reports naming the same competition must still name the same
  // sides, without which two different fixtures in one league look identical.
  if (COMPETITION.test(text)) scores.set("sport", (scores.get("sport") || 0) + 3);
  // Entertainment is deliberately left as "other": it has no marker set of its
  // own, and typing it as sport on the word "tour" caused false mismatches.
  if (/entertainment/i.test(categoryHint || "")) return new Map();
  for (const { type, re } of HINT_TYPES) {
    if (re.test(categoryHint || "")) scores.set(type, (scores.get(type) || 0) + 2);
  }
  return scores;
}

/**
 * The type only counts as settled when it is clearly ahead of the runner-up.
 * An unsettled type reads as "other", which is compatible with everything, so
 * the pair is judged on entities and wording instead of on a coin-flip label.
 */
function detectEventType(text: string, categoryHint?: string): { type: EventType; settled: boolean } {
  const scores = scoreEventTypes(text, categoryHint);
  if (!scores.size) return { type: "other", settled: false };
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const [topType, topScore] = ranked[0];
  const runnerUp = ranked[1]?.[1] || 0;
  return { type: topType, settled: topScore >= 2 && topScore >= runnerUp * 2 };
}

function detectOutcomes(text: string): string[] {
  const keys = new Set<string>();
  for (const v of HIGH_RISK_OUTCOME_VERBS) {
    if (v.re.test(text)) keys.add(v.key);
  }
  // won and defeated are compatible win-direction signals — drop false "lost"
  if ((keys.has("won") || keys.has("defeated")) && keys.has("lost")) {
    // Keep lost only if explicit lose wording without beat/defeat/win
    if (!/\b(loses?|lost|falls?\s+behind|beaten\s+by)\b/i.test(text)) {
      keys.delete("lost");
    }
  }
  return [...keys];
}

function pickAction(text: string): string | null {
  const outcomes = detectOutcomes(text);
  // Prefer procedural/status outcomes over generic died_or_killed when both present
  const prefer = ["pleaded_guilty", "charged", "convicted", "acquitted", "won", "lost", "defeated", "launched", "approved", "rejected"];
  for (const p of prefer) {
    if (outcomes.includes(p)) return p;
  }
  if (outcomes[0]) return outcomes[0];
  const m = text.match(
    /\b(announc\w*|confirm\w*|unveil\w*|plead\w*|launch\w*|open\w*|close\w*|cut\w*|rais\w*|sign\w*|charg\w*|arrest\w*|vote\w*|pass\w*|block\w*)\b/i,
  );
  return m ? m[0].toLowerCase().replace(/(ed|ing|s)$/, "") : null;
}

function competitionOrInstitution(text: string): string | null {
  const c = text.match(COMPETITION);
  if (c) return c[0].toLowerCase();
  const i = text.match(INSTITUTION);
  return i ? i[0].toLowerCase() : null;
}

/** Sport teams / clubs often appear as proper names or known tokens. */
/**
 * Events that carry a proper name of their own — a named storm, operation or
 * summit. The name denotes one event by construction, so two reports using the
 * same one are describing the same thing, which no amount of shared common
 * nouns can establish on its own.
 */
function namedEvent(text: string): string | null {
  const all = text.matchAll(
    /\b(hurricane|tropical storm|typhoon|cyclone|storm|wildfire|operation|summit|referendum)\s+([A-Za-z][A-Za-z]{2,})/gi,
  );
  for (const m of all) {
    const name = m[2];
    // The name must be capitalised, or "storm damage" and "summit talks" read
    // as names. Every candidate is checked because the same text often states
    // the designator in lower case first.
    if (name[0] !== name[0].toUpperCase()) continue;
    if (/^(damage|talks?|season|warning|watch|surge|update|force|system|track|path)$/i.test(name)) continue;
    // "Storm Storm" is the designator repeating, not a name.
    if (name.toLowerCase() === m[1].toLowerCase()) continue;
    return `${m[1].toLowerCase()} ${name.toLowerCase()}`;
  }
  return null;
}

function sportSides(text: string): string[] {
  const known =
    text.match(
      /\b(Arsenal|Chelsea|Liverpool|Tottenham|Manchester United|Manchester City|West Ham|Charlton|PSG|Real Madrid|Barcelona|Celtic|Rangers)\b/gi,
    ) || [];
  return [...new Set(known.map((x) => x.toLowerCase()))];
}

/**
 * Build a normalized event spine from title + body excerpt.
 */
export function buildEventSpine(input: {
  title: string;
  text?: string;
  categoryHint?: string;
}): EventSpine {
  const title = (input.title || "").trim();
  const text = `${title}\n${(input.text || "").slice(0, 4000)}`;
  const typed = detectEventType(text, input.categoryHint);
  const eventType = typed.type;
  const names = extractProperNames(`${title}. ${text.slice(0, 1200)}`);
  const primaryEntities = [...new Set(names)].slice(0, 6);
  const secondaryEntities = [...new Set(names)].slice(6, 12);
  const action = pickAction(text);
  const outcomes = detectOutcomes(text);
  const resultOrStatus = outcomes[0] || null;
  const location = extractLocation(text);
  const eventDate = extractDate(text);
  const comp = competitionOrInstitution(text);
  const sides = eventType === "sport" ? sportSides(text) : [];

  // Object: distinctive nouns from title after removing entities/stop
  const titleToks = tokens(title).filter(
    (t) => !primaryEntities.some((e) => e.toLowerCase().includes(t)) && t.length > 3,
  );
  const object = titleToks.slice(0, 5).join(" ") || null;

  const distinctive = [
    ...sides,
    ...primaryEntities.map((e) => e.toLowerCase()),
    ...(comp ? [comp] : []),
    ...(location ? [location.toLowerCase()] : []),
    ...titleToks.filter((t) => t.length >= 5).slice(0, 8),
  ];

  // Tokenize multi-word entities so Title-Case headlines still share "maryam","moshiri","cancer"
  const distinctiveTokens = [
    ...new Set(
      distinctive
        .flatMap((d) =>
          d
            .toLowerCase()
            .split(/[^a-z0-9]+/)
            .map(normToken)
            .filter((t) => t.length >= 4 && !STOP.has(t)),
        )
        .filter(Boolean),
    ),
  ];

  const signatureParts: string[] = [eventType];
  if (comp) signatureParts.push(`comp:${comp}`);
  if (sides.length >= 2) signatureParts.push(`sides:${sides.sort().join("+")}`);
  else if (sides.length === 1) signatureParts.push(`side:${sides[0]}`);
  if (primaryEntities[0]) signatureParts.push(`ent:${primaryEntities[0].toLowerCase()}`);
  if (primaryEntities[1]) signatureParts.push(`ent2:${primaryEntities[1].toLowerCase()}`);
  if (action) signatureParts.push(`act:${action}`);
  if (resultOrStatus) signatureParts.push(`res:${resultOrStatus}`);
  if (object) signatureParts.push(`obj:${object.split(" ").slice(0, 3).join("_")}`);
  if (location) signatureParts.push(`loc:${location.toLowerCase()}`);
  if (eventDate) signatureParts.push(`date:${eventDate}`);

  return {
    eventType,
    eventTypeSettled: typed.settled,
    primaryEntities,
    secondaryEntities,
    action,
    object,
    location,
    jurisdiction: location,
    competitionOrInstitution: comp,
    eventDate,
    resultOrStatus,
    signature: signatureParts.join("|"),
    distinctiveTokens,
  };
}

function jaccard(a: string[], b: string[]): number {
  const A = new Set(a.map(normToken).filter(Boolean));
  const B = new Set(b.map(normToken).filter(Boolean));
  if (!A.size || !B.size) return 0;
  let o = 0;
  for (const x of A) if (B.has(x)) o += 1;
  return o / (A.size + B.size - o);
}

function entityOverlap(a: string[], b: string[]): { shared: string[]; score: number } {
  const shared: string[] = [];
  for (const x of a) {
    const xl = x.toLowerCase();
    for (const y of b) {
      const yl = y.toLowerCase();
      if (xl === yl || (xl.length >= 5 && yl.includes(xl)) || (yl.length >= 5 && xl.includes(yl))) {
        shared.push(x);
        break;
      }
    }
  }
  const score = shared.length / Math.max(1, Math.min(a.length, b.length, 3));
  return { shared, score: Math.min(1, score) };
}

/**
 * Detect contradictory outcome verbs between two texts (won vs lost, etc.).
 */
export function detectOutcomeConflicts(textA: string, textB: string): string[] {
  const a = new Set(detectOutcomes(textA));
  const b = new Set(detectOutcomes(textB));
  const conflicts: string[] = [];
  for (const v of HIGH_RISK_OUTCOME_VERBS) {
    if (!v.opposite) continue;
    if (a.has(v.key) && b.has(v.opposite)) {
      conflicts.push(`${v.key}_vs_${v.opposite}`);
    }
  }
  // Direct opposite pairs already covered; also catch won vs lost both ways
  if ((a.has("won") && b.has("lost")) || (a.has("lost") && b.has("won"))) {
    if (!conflicts.includes("won_vs_lost") && !conflicts.includes("lost_vs_won")) {
      conflicts.push("won_vs_lost");
    }
  }
  return [...new Set(conflicts)];
}

/**
 * Compare two spines / source texts for same underlying event.
 */
export function assessSameEvent(input: {
  spineA: EventSpine;
  spineB: EventSpine;
  textA?: string;
  textB?: string;
}): SameEventAssessment {
  const { spineA, spineB } = input;
  const evidence: string[] = [];
  const conflicts: string[] = [];
  let score = 0;

  const outcomeConflicts = detectOutcomeConflicts(
    `${spineA.signature} ${input.textA || ""}`,
    `${spineB.signature} ${input.textB || ""}`,
  );
  if (outcomeConflicts.length) {
    conflicts.push(...outcomeConflicts);
  }

  // Type compatibility
  const typeOk =
    spineA.eventType === spineB.eventType ||
    (COMPATIBLE_TYPES[spineA.eventType] || []).includes(spineB.eventType) ||
    (COMPATIBLE_TYPES[spineB.eventType] || []).includes(spineA.eventType);
  if (spineA.eventType === spineB.eventType) {
    score += 0.12;
    evidence.push(`same_type:${spineA.eventType}`);
  } else if (typeOk) {
    score += 0.08;
    evidence.push(`compatible_type:${spineA.eventType}/${spineB.eventType}`);
  } else if (
    spineA.eventType !== "other" &&
    spineB.eventType !== "other" &&
    // Only a type both sides actually established can contradict the other.
    // An unsettled label is a guess, and penalising a guess sank pairs that
    // agreed on every entity, number and date they stated.
    spineA.eventTypeSettled &&
    spineB.eventTypeSettled
  ) {
    conflicts.push(`type_mismatch:${spineA.eventType}_vs_${spineB.eventType}`);
    score -= 0.25;
  }

  // Competition / institution must match when both present
  if (spineA.competitionOrInstitution && spineB.competitionOrInstitution) {
    if (spineA.competitionOrInstitution === spineB.competitionOrInstitution) {
      score += 0.22;
      evidence.push(`same_competition:${spineA.competitionOrInstitution}`);
    } else {
      // Related football comps can still be different events (WSL match vs UCL)
      conflicts.push(
        `competition_mismatch:${spineA.competitionOrInstitution}_vs_${spineB.competitionOrInstitution}`,
      );
      score -= 0.15;
    }
  }

  const ents = entityOverlap(spineA.primaryEntities, spineB.primaryEntities);
  if (ents.shared.length >= 2) {
    score += 0.32;
    evidence.push(`shared_entities:${ents.shared.slice(0, 3).join(",")}`);
    score += 0.18;
    evidence.push("strong_multi_entity_identity");
  } else if (ents.shared.length === 1) {
    score += 0.16;
    evidence.push(`shared_entity:${ents.shared[0]}`);
    if (ents.shared[0].split(" ").length >= 2 || ents.shared[0].length >= 10) {
      score += 0.1;
      evidence.push("strong_single_entity");
    }
  } else {
    // Sport sides as entities
    const sidesA = sportSides(`${spineA.signature} ${input.textA || ""}`);
    const sidesB = sportSides(`${spineB.signature} ${input.textB || ""}`);
    const sideShare = sidesA.filter((s) => sidesB.includes(s));
    if (sideShare.length >= 2) {
      score += 0.3;
      evidence.push(`same_teams:${sideShare.join("+")}`);
    } else if (sideShare.length === 1 && spineA.competitionOrInstitution === spineB.competitionOrInstitution) {
      score += 0.08;
      evidence.push(`one_shared_team:${sideShare[0]}`);
    } else {
      conflicts.push("no_shared_principal_entity");
      score -= 0.2;
    }
  }

  // Action / result
  if (spineA.resultOrStatus && spineB.resultOrStatus) {
    if (spineA.resultOrStatus === spineB.resultOrStatus) {
      score += 0.16;
      evidence.push(`same_result:${spineA.resultOrStatus}`);
      if (ents.shared.length >= 2) {
        score += 0.08;
        evidence.push("result_with_shared_entities");
      }
    }
  } else if (spineA.action && spineB.action && spineA.action === spineB.action) {
    score += 0.1;
    evidence.push(`same_action:${spineA.action}`);
  }

  // Location
  if (spineA.location && spineB.location) {
    const la = spineA.location.toLowerCase();
    const lb = spineB.location.toLowerCase();
    if (la === lb || la.includes(lb) || lb.includes(la)) {
      score += 0.1;
      evidence.push(`same_location:${spineA.location}`);
    }
  }

  // Date compatibility (soft)
  if (spineA.eventDate && spineB.eventDate) {
    if (spineA.eventDate === spineB.eventDate) {
      score += 0.08;
      evidence.push(`same_date:${spineA.eventDate}`);
    }
  }

  // Distinctive token overlap (not generic topic words)
  const dist = jaccard(spineA.distinctiveTokens, spineB.distinctiveTokens);
  if (dist >= 0.45) {
    score += 0.22;
    evidence.push(`distinctive_overlap:${dist.toFixed(2)}`);
  } else if (dist >= 0.35) {
    score += 0.18;
    evidence.push(`distinctive_overlap:${dist.toFixed(2)}`);
  } else if (dist >= 0.2) {
    score += 0.08;
    evidence.push(`weak_distinctive_overlap:${dist.toFixed(2)}`);
  } else if (dist < 0.1 && ents.shared.length < 1) {
    conflicts.push("low_distinctive_overlap");
    score -= 0.12;
  }

  // Object / topic phrase overlap from titles
  if (spineA.object && spineB.object) {
    const objJac = jaccard(spineA.object.split(/\s+/), spineB.object.split(/\s+/));
    if (objJac >= 0.4) {
      score += 0.12;
      evidence.push(`object_overlap:${objJac.toFixed(2)}`);
    } else if (
      objJac < 0.15 &&
      ents.shared.length < 2 &&
      !(
        spineA.resultOrStatus &&
        spineA.resultOrStatus === spineB.resultOrStatus &&
        ents.shared.length >= 1
      )
    ) {
      // Different story objects (hockey gear vs honey tariffs; NHS boards vs datacentre)
      // Skip penalty when same principal entity already shares the same outcome.
      conflicts.push("object_mismatch");
      score -= 0.18;
    }
  }

  // Shared numeric figures (job cuts, scores, dollar amounts) are strong identity signals
  const normNum = (n: string) => n.toLowerCase().replace(/,/g, "").replace(/\s+/g, "");
  const numsA = new Set(
    (
      ((input.textA || "") + " " + (spineA.object || "")).match(
        /\b\$?\d[\d,]*(?:\.\d+)?(?:\s*(?:percent|%|million|billion|thousand))?\b/gi,
      ) || []
    ).map(normNum),
  );
  const numsB = new Set(
    (
      ((input.textB || "") + " " + (spineB.object || "")).match(
        /\b\$?\d[\d,]*(?:\.\d+)?(?:\s*(?:percent|%|million|billion|thousand))?\b/gi,
      ) || []
    ).map(normNum),
  );
  const sharedNums = [...numsA].filter((n) => numsB.has(n) && n.replace(/\D/g, "").length >= 2);
  if (sharedNums.length) {
    score += 0.14;
    evidence.push(`shared_figures:${sharedNums.slice(0, 3).join(",")}`);
    if (ents.shared.length >= 1 && spineA.resultOrStatus === spineB.resultOrStatus) {
      score += 0.12;
      evidence.push("entity_outcome_figure_lock");
    }
  }

  // Company/person + same directional outcome (cuts/launched/won) is strong even without location
  if (
    ents.shared.length >= 1 &&
    spineA.resultOrStatus &&
    spineB.resultOrStatus &&
    spineA.resultOrStatus === spineB.resultOrStatus &&
    ["cuts", "raised", "launched", "approved", "rejected", "won", "lost", "pleaded_guilty", "charged"].includes(
      spineA.resultOrStatus,
    )
  ) {
    score += 0.1;
    evidence.push("entity_outcome_alignment");
  }

  // Sport: shared sides + competition is strong same-event evidence
  if (spineA.eventType === "sport" || spineB.eventType === "sport") {
    const sidesA = sportSides(`${spineA.signature} ${input.textA || ""}`);
    const sidesB = sportSides(`${spineB.signature} ${input.textB || ""}`);
    const sideShare = sidesA.filter((s) => sidesB.includes(s));
    if (sideShare.length >= 2) {
      score += 0.22;
      evidence.push(`sport_sides:${sideShare.join("+")}`);
    }
    // Shared scoreline digits (e.g. 3-0)
    const scoreA = (input.textA || "").match(/\b\d\s*[-–]\s*\d\b/);
    const scoreB = (input.textB || "").match(/\b\d\s*[-–]\s*\d\b/);
    if (scoreA && scoreB && scoreA[0].replace(/\s/g, "") === scoreB[0].replace(/\s/g, "")) {
      score += 0.12;
      evidence.push(`same_scoreline:${scoreA[0]}`);
    }
  }

  const namedA = namedEvent(`${spineA.signature} ${input.textA || ""}`);
  const namedB = namedEvent(`${spineB.signature} ${input.textB || ""}`);
  if (namedA && namedB && namedA === namedB) {
    score += 0.15;
    evidence.push(`shared_named_event:${namedA}`);
  } else if (namedA && namedB && namedA !== namedB) {
    conflicts.push(`named_event_mismatch:${namedA}_vs_${namedB}`);
    score -= 0.2;
  }

  // Competition alone is never enough (Italian GP Hamilton ≠ Antonelli win).
  // The competition is the venue both events share, so naming it cannot be the
  // shared identity that admits the pair: two fixtures in one league name the
  // same league while being different events. Only participants count here.
  const hasCompetition =
    spineA.competitionOrInstitution &&
    spineB.competitionOrInstitution &&
    spineA.competitionOrInstitution === spineB.competitionOrInstitution;
  const competitionName = (spineA.competitionOrInstitution || "").toLowerCase();
  const sharedParticipants = ents.shared.filter(
    (e) => !competitionName || !e.toLowerCase().includes(competitionName),
  );
  if (hasCompetition && sharedParticipants.length < 1) {
    const sidesA = sportSides(`${spineA.signature} ${input.textA || ""}`);
    const sidesB = sportSides(`${spineB.signature} ${input.textB || ""}`);
    const sideShare = sidesA.filter((s) => sidesB.includes(s));
    if (sideShare.length < 2 && sharedNums.length < 1) {
      conflicts.push("competition_only_insufficient");
      score = Math.min(score, 0.4);
    }
  }

  // Hard reject only on outcome contradictions (not type_mismatch strings containing _vs_)
  const outcomeConflict = conflicts.filter(
    (c) =>
      /^(won|lost|approved|rejected|died|acquitted|convicted|banned|allows|opened|closed|raised|cuts)_vs_/.test(
        c,
      ) || c === "won_vs_lost" || c === "lost_vs_won",
  );
  if (outcomeConflict.length) {
    score = Math.min(score, 0.35);
  }

  const confidence = Math.max(0, Math.min(1, Number(score.toFixed(3))));
  const ok =
    confidence >= SAME_EVENT_CONFIDENCE_THRESHOLD && outcomeConflict.length === 0;

  return {
    same_event_confidence: confidence,
    same_event_evidence: evidence,
    same_event_conflicts: conflicts,
    ok,
    reason: ok
      ? "same_event"
      : outcomeConflict.length
        ? "CONFLICTING_FACTS"
        : confidence < SAME_EVENT_CONFIDENCE_THRESHOLD
          ? "RESEARCH_MORE:same_event_low_confidence"
          : "not_same_event",
  };
}

/**
 * Quick pair check from titles + texts (builds spines internally).
 */
export function assessSourcePairSameEvent(input: {
  titleA: string;
  textA: string;
  titleB: string;
  textB: string;
  categoryHint?: string;
}): SameEventAssessment {
  const spineA = buildEventSpine({
    title: input.titleA,
    text: input.textA,
    categoryHint: input.categoryHint,
  });
  const spineB = buildEventSpine({
    title: input.titleB,
    text: input.textB,
    categoryHint: input.categoryHint,
  });
  return assessSameEvent({
    spineA,
    spineB,
    textA: `${input.titleA}\n${input.textA}`,
    textB: `${input.titleB}\n${input.textB}`,
  });
}
