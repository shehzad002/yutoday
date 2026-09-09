/**
 * Canonical predicate/action families.
 *
 * Two differently worded sentences express the same proposition only when their
 * verbs belong to the same family. Families are the single source of truth for:
 *   - which clauses are eventive enough to become atomic facts
 *   - which surface verb maps to which canonical predicate
 *   - whether a predicate is an outcome (CORE-eligible) or scaffolding
 *   - whether a passage lexically entails a canonical predicate
 *   - whether two facts may be compared at all
 *
 * Families never merge with each other. Widening a family widens recall;
 * it never merges opposed outcomes, because opposed outcomes live in
 * separate families (approved/rejected, raised/lowered, banned/lifted,
 * suspended/resumed, won/lost, arrested/detained).
 */

export type PredicateFamily = {
  /** Canonical predicate id. Stable — used in claims, fixtures and gates. */
  id: string;
  /** Regex source matching every accepted surface inflection. */
  surface: string;
  /** Outcome families may become CORE. Scaffolding families may not. */
  outcome: boolean;
  /**
   * Communication/announcement families. An announcement of an action can be
   * reduced to the announcement claim, never upgraded to the action itself.
   */
  communication?: boolean;
  /** Higher tiers are matched first so outcomes beat "said/announced" scaffolding. */
  tier: 1 | 2;
};

/**
 * Tier 1 = concrete outcomes. Tier 2 = communication / weaker scaffolding.
 * Within a tier the leftmost match in the sentence wins, preserving the
 * previous "priority verb beats generic verb" behaviour.
 */
export const PREDICATE_FAMILIES: PredicateFamily[] = [
  // ---- movement of people out of roles -------------------------------------
  {
    id: "stepping_down",
    tier: 1,
    outcome: true,
    surface: String.raw`resign(?:s|ed|ing|ation)?|retir(?:e|es|ed|ing|ement)|step(?:s|ped|ping)?\s+(?:down|aside)|stepped\s+down|stand(?:s|ing)?\s+down|stood\s+down|depart(?:s|ed|ing|ure)?|quit(?:s|ting)?|leav(?:e|es|ing)\s+(?:the\s+)?(?:post|role|job|position|leadership)|left\s+(?:the\s+)?(?:post|role|job|position|leadership)`,
  },
  {
    id: "appointed",
    tier: 1,
    outcome: true,
    surface: String.raw`appoint(?:s|ed|ing|ment)?|nominat(?:e|es|ed|ing)|promot(?:e|es|ed)\s+to|install(?:s|ed)\s+as|nam(?:e|es|ed)\s+(?:as\s+)?(?:the\s+)?(?:new\s+)?(?:chief|head|director|secretary|president|chair|manager|coach|ceo)`,
  },
  {
    id: "hired",
    tier: 1,
    outcome: true,
    surface: String.raw`hir(?:e|es|ed|ing)|recruit(?:s|ed|ing)`,
  },
  {
    id: "fired",
    tier: 1,
    outcome: true,
    surface: String.raw`fir(?:e|es|ed)\s+(?:the\s+)?[a-z]|sack(?:s|ed|ing)|ous(?:t|ts|ted|ting)|dismiss(?:es|ed)\s+(?:the\s+)?(?:head|chief|director|manager|coach|minister)`,
  },
  {
    id: "cut",
    tier: 1,
    outcome: true,
    surface: String.raw`cut(?:s|ting)?|reduc(?:e|es|ed|ing)|slash(?:es|ed|ing)?|eliminat(?:e|es|ed|ing)|lay(?:s)?\s+off|laid\s+off|layoff(?:s)?|downsiz(?:e|es|ed|ing)|ax(?:e|es|ed)|trim(?:s|med|ming)?`,
  },

  // ---- legal / enforcement --------------------------------------------------
  {
    id: "charged",
    tier: 1,
    outcome: true,
    surface: String.raw`charg(?:e|es|ed|ing)\s+(?:[a-z]+\s+){0,4}?with|charg(?:e|es|ed)\s+(?:him|her|them)|(?:face|faces|faced)\s+charges|indict(?:s|ed|ment)?|prosecut(?:e|es|ed|ing)`,
  },
  { id: "arrested", tier: 1, outcome: true, surface: String.raw`arrest(?:s|ed|ing)?|apprehend(?:s|ed|ing)?|taken\s+into\s+custody` },
  { id: "detained", tier: 1, outcome: true, surface: String.raw`detain(?:s|ed|ing|ment)?` },
  { id: "questioned", tier: 1, outcome: true, surface: String.raw`question(?:s|ed|ing)\s+(?:by|the)|stopped\s+and\s+question(?:ed|ing)` },
  { id: "sentenced", tier: 1, outcome: true, surface: String.raw`sentenc(?:e|es|ed|ing)|jail(?:s|ed|ing)?|imprison(?:s|ed|ment)?` },
  { id: "convicted", tier: 1, outcome: true, surface: String.raw`convict(?:s|ed|ion)?|found\s+guilty|plead(?:s|ed)?\s+guilty|pleaded\s+guilty` },
  { id: "acquitted", tier: 1, outcome: true, surface: String.raw`acquit(?:s|ted|tal)?|cleared\s+of|found\s+not\s+guilty` },
  {
    id: "sued",
    tier: 1,
    outcome: true,
    surface: String.raw`su(?:e|es|ed|ing)|lawsuit\s+against|legal\s+action\s+against`,
  },
  {
    id: "filed",
    tier: 1,
    outcome: true,
    surface: String.raw`fil(?:e|es|ed|ing)\s+(?:for|a|an|its|their|the)|lodg(?:e|es|ed)\s+(?:a|an)|submitt?(?:s|ed)\s+(?:a|an|its)|petition(?:s|ed)\s+for`,
  },
  { id: "fined", tier: 1, outcome: true, surface: String.raw`fin(?:e|es|ed)\s+(?:[A-Za-z]+\s+){0,3}?\$?\d|penali[sz](?:e|es|ed)` },
  { id: "investigating", tier: 1, outcome: true, surface: String.raw`investigat(?:e|es|ed|ing|ion)|prob(?:e|es|ed|ing)\s+(?:into|the)|open(?:s|ed)\s+an\s+(?:investigation|inquiry)` },
  { id: "settled", tier: 1, outcome: true, surface: String.raw`settl(?:e|es|ed|ement)` },

  // ---- policy / regulation --------------------------------------------------
  {
    id: "banned",
    tier: 1,
    outcome: true,
    surface: String.raw`ban(?:s|ned|ning)?|prohibit(?:s|ed|ing|ion)?|outlaw(?:s|ed|ing)?|forbid(?:s|den|ding)?|bar(?:s|red|ring)\s+(?:the\s+)?(?:import|export|sale|entry|trade)|no\s+longer\s+(?:be\s+)?(?:allowed|permitted)`,
  },
  {
    id: "lifted_restriction",
    tier: 1,
    outcome: true,
    surface: String.raw`lift(?:s|ed|ing)\s+(?:the\s+)?(?:ban|sanctions?|restrictions?|curbs?)|repeal(?:s|ed|ing)?|revok(?:e|es|ed)|rescind(?:s|ed)?|scrapp?(?:s|ed)\s+the`,
  },
  {
    id: "imposed",
    tier: 1,
    outcome: true,
    surface: String.raw`impos(?:e|es|ed|ing)|introduc(?:e|es|ed|ing)\s+(?:new\s+|counter-?|retaliatory\s+)?(?:tariffs?|levies|duties|taxes?|measures?|sanctions?|restrictions?|rules?|curbs?)|lev(?:y|ies|ied)|slapp?(?:s|ed)\s+(?:new\s+)?(?:tariffs?|duties|sanctions?)|enact(?:s|ed|ing)?|brought\s+in\s+(?:new\s+)?(?:tariffs?|rules?|measures?)|put(?:s)?\s+in\s+place`,
  },
  { id: "sanctioned", tier: 1, outcome: true, surface: String.raw`sanction(?:s|ed|ing)?\b` },
  { id: "approved", tier: 1, outcome: true, surface: String.raw`approv(?:e|es|ed|al)|authoris(?:e|es|ed)|authoriz(?:e|es|ed)|greenlight(?:s|ed)?|ratif(?:y|ies|ied)|clear(?:s|ed)\s+(?:the\s+way|for)` },
  { id: "rejected", tier: 1, outcome: true, surface: String.raw`reject(?:s|ed|ing|ion)?|refus(?:e|es|ed|al)|turn(?:s|ed)\s+down|veto(?:s|ed|es)?|block(?:s|ed|ing)\s+(?:the\s+)?(?:deal|bid|sale|import|export|plan)` },
  { id: "ordered", tier: 1, outcome: true, surface: String.raw`order(?:s|ed|ing)?|mandat(?:e|es|ed)|instruct(?:s|ed|ing)?|direct(?:s|ed)\s+(?:the|all)` },
  { id: "warned", tier: 1, outcome: true, surface: String.raw`warn(?:s|ed|ing)?|caution(?:s|ed|ing)?|alert(?:s|ed|ing)?\b|advisory\s+(?:was\s+)?(?:issued|in\s+effect)` },
  {
    id: "suspended",
    tier: 1,
    outcome: true,
    surface: String.raw`suspend(?:s|ed|ing|sion)?|halt(?:s|ed|ing)?|paus(?:e|es|ed)|freez(?:e|es|ing)|froze|shut(?:s|ting)?\s+down|clos(?:e|es|ed|ing)\s+(?:the\s+)?(?:plant|factory|border|airport|school|museum|office)`,
  },
  { id: "resumed", tier: 1, outcome: true, surface: String.raw`resum(?:e|es|ed)|restart(?:s|ed|ing)?|reopen(?:s|ed|ing)?` },
  { id: "evacuated", tier: 1, outcome: true, surface: String.raw`evacuat(?:e|es|ed|ing|ion)|order(?:s|ed)\s+to\s+(?:leave|flee)|fle(?:e|es|d|eing)` },
  { id: "seized", tier: 1, outcome: true, surface: String.raw`seiz(?:e|es|ed|ure)|confiscat(?:e|es|ed)|impound(?:s|ed)?|captur(?:e|es|ed)` },
  { id: "recalled", tier: 1, outcome: true, surface: String.raw`recall(?:s|ed|ing)\s+(?:the\s+)?(?:product|vehicles?|cars?|batches?|units?)|issu(?:e|es|ed)\s+a\s+recall` },
  { id: "declared_emergency", tier: 1, outcome: true, surface: String.raw`declar(?:e|es|ed)\s+(?:a\s+)?(?:state\s+of\s+)?emergency|state\s+of\s+emergency\s+(?:was\s+)?declared` },

  // ---- conflict / harm ------------------------------------------------------
  // Must precede "launched": the particle reverses the sense, so "struck back
  // at Washington" is retaliation over policy, not a military strike.
  {
    id: "retaliated",
    tier: 1,
    outcome: true,
    surface: String.raw`(?:struck|strike[sd]?|hit|hits|fought|fight(?:s)?|push(?:es|ed)?|punch(?:es|ed)?)\s+back|retaliat(?:e|es|ed|ion|ory)|counter-?(?:attack|measure|strike)s?|respond(?:s|ed)\s+in\s+kind`,
  },
  {
    id: "launched",
    tier: 1,
    outcome: true,
    surface: String.raw`launch(?:es|ed|ing)?|strik(?:e|es|ing)|struck|bomb(?:s|ed|ing)?|shell(?:s|ed|ing)?|rai(?:d|ds|ded)|carried\s+out\s+(?:a\s+)?(?:strike|attack|raid)|attack(?:s|ed|ing)?|target(?:s|ed|ing)?`,
  },
  { id: "died_or_killed", tier: 1, outcome: true, surface: String.raw`kill(?:s|ed|ing)?|die(?:s|d)?|dead|death(?:s)?|fatally|perish(?:es|ed)?|passed\s+away|succumb(?:s|ed)` },
  { id: "injured", tier: 1, outcome: true, surface: String.raw`injur(?:e|es|ed|ies|y)|wound(?:s|ed|ing)?|hospitalis(?:e|ed)|hospitaliz(?:e|ed)` },
  { id: "crashed", tier: 1, outcome: true, surface: String.raw`crash(?:es|ed|ing)?|collid(?:e|es|ed)|derail(?:s|ed)?|overran\s+the\s+runway|capsiz(?:e|es|ed)` },
  { id: "rescued", tier: 1, outcome: true, surface: String.raw`rescu(?:e|es|ed)|recover(?:s|ed)\s+(?:the\s+)?(?:bodies|victims|children)|found\s+(?:\d+\s+)?(?:missing|safe)|locat(?:e|es|ed)\s+(?:\d+\s+)?(?:missing|children)` },

  // ---- corporate / money ----------------------------------------------------
  { id: "acquired", tier: 1, outcome: true, surface: String.raw`acquir(?:e|es|ed|ing|isition|ition)|buy(?:s|ing)?\s+(?:the\s+)?(?:company|stake|business)|bought\s+(?:the\s+)?(?:company|stake|business)|tak(?:e|es|ing)\s+over|took\s+over` },
  { id: "merged", tier: 1, outcome: true, surface: String.raw`merg(?:e|es|ed|er|ing)` },
  { id: "signed", tier: 1, outcome: true, surface: String.raw`sign(?:s|ed|ing)?|ink(?:s|ed)|agree(?:s|d|ing)?\s+(?:to|on|a)\s+(?:a\s+)?(?:deal|contract|extension|terms|agreement)|extend(?:s|ed|ing)\s+(?:his|her|their|its)\s+(?:contract|deal)` },
  { id: "re-signed", tier: 1, outcome: true, surface: String.raw`re-?sign(?:s|ed|ing)?` },
  { id: "received", tier: 1, outcome: true, surface: String.raw`receiv(?:e|es|ed|ing)|obtain(?:s|ed)|secur(?:e|es|ed)\s+(?:a|an|the)\s+(?:loan|deal|funding|contract|grant)|land(?:s|ed)\s+(?:a|an|the)\s+(?:loan|deal|contract)|granted\s+(?:a|an|the)` },
  { id: "awarded", tier: 1, outcome: true, surface: String.raw`award(?:s|ed|ing)?|present(?:s|ed|ing)?|hand(?:s|ed)\s+(?:the|a)` },
  { id: "raised", tier: 1, outcome: true, surface: String.raw`rais(?:e|es|ed)\s+(?:rates?|the\s+rate|prices?|taxes?|the\s+cap)|hik(?:e|es|ed)|increas(?:e|es|ed)\s+(?:rates?|prices?|taxes?|tariffs?)|boost(?:s|ed)` },
  { id: "lowered", tier: 1, outcome: true, surface: String.raw`lower(?:s|ed)\s+(?:rates?|prices?|taxes?)|decreas(?:e|es|ed)\s+(?:rates?|prices?)` },
  { id: "rose", tier: 1, outcome: true, surface: String.raw`ros(?:e|en)|climb(?:s|ed|ing)?|jump(?:s|ed|ing)?|surg(?:e|es|ed|ing)|soar(?:s|ed|ing)?|rall(?:y|ies|ied)|gain(?:s|ed)\s+\d` },
  { id: "fell", tier: 1, outcome: true, surface: String.raw`fell|fall(?:s|ing)?|drop(?:s|ped|ping)?|plung(?:e|es|ed|ing)|tumbl(?:e|es|ed|ing)|slid(?:e|es)?|sank|slump(?:s|ed)?` },

  // ---- competition ----------------------------------------------------------
  { id: "won", tier: 1, outcome: true, surface: String.raw`won|wins|win|triumph(?:s|ed)?|clinch(?:es|ed)?|victor(?:y|ious)` },
  { id: "lost", tier: 1, outcome: true, surface: String.raw`lost|lose(?:s)?|losing|fell\s+to` },
  { id: "scored_or_defeated", tier: 1, outcome: true, surface: String.raw`scor(?:e|es|ed|ing)|defeat(?:s|ed|ing)?|beat(?:s|en)?|thrash(?:es|ed)?|edg(?:e|es|ed)\s+(?:past|out)?|overcame|overcom(?:e|es)|sees?\s+off|saw\s+off|drew\s+with|held\s+to\s+a\s+draw` },
  { id: "voted", tier: 1, outcome: true, surface: String.raw`vot(?:e|es|ed|ing)|elect(?:s|ed|ing|ion)?|ballot(?:s|ed)?|referendum` },
  { id: "joined", tier: 1, outcome: true, surface: String.raw`join(?:s|ed|ing)?` },
  { id: "withdrew", tier: 1, outcome: true, surface: String.raw`withdraw(?:s|ing)?|withdrew|withdrawal|pull(?:s|ed)\s+out|exit(?:s|ed|ing)?\s+(?:the\s+)?(?:race|contest|deal)|drop(?:s|ped)\s+out` },

  // ---- publication / disclosure --------------------------------------------
  { id: "released", tier: 1, outcome: true, surface: String.raw`releas(?:e|es|ed)\s+(?:the\s+)?(?:report|data|figures|statement|film|album|footage)|publish(?:es|ed)\s+(?:the\s+)?(?:report|data|figures|findings)` },
  { id: "removed", tier: 1, outcome: true, surface: String.raw`remov(?:e|es|ed|ing)|taken\s+down|took\s+down|pull(?:s|ed)\s+(?:the\s+)?(?:post|video|episode|advert)` },

  // ---- coming into force ----------------------------------------------------
  // Tariffs, laws and sanctions are reported as taking effect at least as often
  // as they are reported being imposed, and it is the same outcome.
  {
    id: "took_effect",
    tier: 1,
    outcome: true,
    surface: String.raw`(?:took|takes|taking|come|comes|came|coming|go|goes|went|going)\s+into\s+(?:effect|force)|took\s+effect|tak(?:e|es)\s+effect|(?:is|are|was|were)\s+in\s+effect|kick(?:s|ed)\s+in|enter(?:s|ed)\s+into\s+force`,
  },
  { id: "threatened", tier: 1, outcome: true, surface: String.raw`threaten(?:s|ed|ing)?|warn(?:s|ed|ing)?\s+(?:of|that\s+it\s+(?:will|would))|vow(?:s|ed)\s+to` },
  {
    id: "issued",
    tier: 1,
    outcome: true,
    surface: String.raw`issu(?:e|es|ed|ing)\s+(?:a|an|the)?\s*(?:warning|order|statement|notice|alert|permit|licence|license|subpoena|apology)`,
  },
  {
    id: "battered",
    tier: 1,
    outcome: true,
    surface: String.raw`pound(?:s|ed|ing)|batter(?:s|ed|ing)|lash(?:es|ed)|slam(?:s|med)\s+into|barrel(?:s|ed|led)\s+(?:in|into|toward|towards)|made\s+landfall`,
  },
  { id: "spread", tier: 1, outcome: true, surface: String.raw`spread(?:s|ing)?|engulf(?:s|ed)|swept\s+(?:through|across)|sweep(?:s|ing)\s+(?:through|across)` },
  {
    id: "passed_legislation",
    tier: 1,
    outcome: true,
    surface: String.raw`pass(?:es|ed)\s+(?:the\s+)?(?:bill|law|legislation|measure|resolution|budget|act)|approv(?:e|es|ed)\s+(?:the\s+)?(?:bill|law|legislation|measure|resolution|budget)`,
  },

  // ---- tier 2: communication / scaffolding ---------------------------------
  {
    id: "announced",
    tier: 2,
    outcome: true,
    communication: true,
    surface: String.raw`announc(?:e|es|ed|ing|ement)|reveal(?:s|ed|ing)?|unveil(?:s|ed|ing)?|confirm(?:s|ed|ing|ation)?|disclos(?:e|es|ed)|declar(?:e|es|ed)|proclaim(?:s|ed)?|diagnos(?:e|es|ed|is)|clarif(?:y|ies|ied)|spells?\s+out|remain(?:s|ed|ing)?`,
  },
  { id: "told", tier: 2, outcome: true, communication: true, surface: String.raw`told` },
  // "state"/"states" is left out: as a bare form it is far more often the noun
  // in "the State Department" or "the United States" than a reporting verb.
  { id: "said", tier: 2, outcome: true, communication: true, surface: String.raw`said|says|say|stated` },
  { id: "called_for", tier: 2, outcome: true, communication: true, surface: String.raw`call(?:s|ed|ing)\s+for|urg(?:e|es|ed|ing)|demand(?:s|ed|ing)?` },
  { id: "accused", tier: 2, outcome: false, communication: true, surface: String.raw`accus(?:e|es|ed|ing|ation)|blam(?:e|es|ed|ing)|alleg(?:e|es|ed|ation)` },
  { id: "denied", tier: 2, outcome: false, communication: true, surface: String.raw`den(?:y|ies|ied|ial)|refut(?:e|es|ed)|dismiss(?:es|ed)\s+(?:the\s+)?(?:claim|allegation|report)` },
];

const BY_ID = new Map(PREDICATE_FAMILIES.map((f) => [f.id, f]));

/**
 * Legacy canonical ids produced by the bespoke explicit-pattern extractors.
 * They keep their own entailment handling and are outcome-eligible.
 */
const LEGACY_OUTCOME_IDS = new Set([
  "warning_status",
  "prompted_response",
  "market_exclusion_threat",
  "caused_impact",
  "season_opener",
  "confronted",
]);

function compile(source: string, flags = "i"): RegExp {
  return new RegExp(`\\b(?:${source})\\b`, flags);
}

const TIER_PATTERNS: Record<1 | 2, RegExp> = {
  1: compile(PREDICATE_FAMILIES.filter((f) => f.tier === 1).map((f) => f.surface).join("|")),
  2: compile(PREDICATE_FAMILIES.filter((f) => f.tier === 2).map((f) => f.surface).join("|")),
};

const FAMILY_PATTERNS = new Map(PREDICATE_FAMILIES.map((f) => [f.id, compile(f.surface)]));

const ANY_EVENTIVE = compile(PREDICATE_FAMILIES.map((f) => f.surface).join("|"));

/** Does this clause contain any recognised eventive verb at all? */
export function hasEventiveVerb(text: string): boolean {
  return ANY_EVENTIVE.test(text);
}

/** Surface pattern for one family — used for passage entailment. */
export function familyPattern(predicate: string): RegExp | null {
  return FAMILY_PATTERNS.get(predicate) || null;
}

/**
 * Leftmost eventive verb in the sentence, outcome families before
 * communication families. Returns null when nothing eventive is present.
 */
export function matchPredicateFamily(
  sentence: string,
): { id: string; surface: string; tier: 1 | 2; index: number } | null {
  for (const tier of [1, 2] as const) {
    const hit = TIER_PATTERNS[tier].exec(sentence);
    if (!hit) continue;
    const surface = hit[0];
    for (const family of PREDICATE_FAMILIES) {
      if (family.tier !== tier) continue;
      if (compile(family.surface).test(surface)) {
        return { id: family.id, surface, tier, index: hit.index };
      }
    }
  }
  return null;
}

/** Outcome predicates may become CORE; scaffolding predicates may not. */
export function isOutcomePredicate(predicate: string): boolean {
  if (LEGACY_OUTCOME_IDS.has(predicate)) return true;
  return BY_ID.get(predicate)?.outcome ?? false;
}

export function isCommunicationPredicate(predicate: string): boolean {
  return BY_ID.get(predicate)?.communication ?? false;
}

export function isKnownPredicate(predicate: string): boolean {
  return BY_ID.has(predicate) || LEGACY_OUTCOME_IDS.has(predicate);
}

/**
 * The controlled set of families a claim may be canonicalised into. Enumerating
 * every surface verb that maps into a family is impossible — English has too
 * many ways to say "imposed" — but the set of families itself is small, closed
 * and reviewable, which is what equivalence and role logic actually depend on.
 */
export function controlledFamilyIds(): string[] {
  return [...new Set(PREDICATE_FAMILIES.map((f) => f.id))];
}

/**
 * Families that assert opposing outcomes. A surface verb may be mapped into a
 * family we have not enumerated, but never into one that contradicts a family
 * its own wording clearly matches.
 */
const OPPOSING: string[][] = [
  ["approved", "rejected"],
  ["raised", "lowered"],
  ["rose", "fell"],
  ["won", "lost"],
  ["suspended", "resumed"],
  ["banned", "lifted_restriction"],
  ["convicted", "acquitted"],
  ["denied", "announced"],
  ["denied", "said"],
  ["hired", "fired"],
  ["joined", "withdrew"],
  ["retaliated", "launched"],
];

export function familiesContradict(a: string, b: string): boolean {
  if (a === b) return false;
  return OPPOSING.some((pair) => pair.includes(a) && pair.includes(b));
}

/**
 * Same family, or one legacy alias pair kept for archived fixtures.
 * Different families never compare equal — that is what keeps opposed
 * outcomes (approved/rejected, raised/lowered, won/lost) unmergeable.
 */
export function sameFamily(a: string, b: string): boolean {
  const na = a.toLowerCase().replace(/\s+/g, "_");
  const nb = b.toLowerCase().replace(/\s+/g, "_");
  return na === nb;
}
