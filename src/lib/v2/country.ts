/**
 * Event geography — WHERE the event primarily concerns, not publisher desk.
 */

import type { V2TargetCountry } from "./config";
import { V2_TARGET_COUNTRIES } from "./config";

export type CountryEvidence = {
  signal: string;
  weight: "very_strong" | "strong" | "weak";
  country: string;
};

export type GeoResult = {
  primary: V2TargetCountry | "INTL" | "OTHER" | "SG";
  secondary: string[];
  international: boolean;
  confidence: "high" | "medium" | "low";
  signals: string[];
  reason: string;
  evidence: CountryEvidence[];
  countriesInvolved: string[];
};

type WeightedHit = { code: string; score: number; evidence: CountryEvidence[] };

/** High-confidence jurisdiction entities — never overridden by publisher hints. */
const ENTITY_MAP: { re: RegExp; code: string; weight: CountryEvidence["weight"]; label: string }[] = [
  { re: /\bnasa\b/i, code: "US", weight: "very_strong", label: "NASA" },
  { re: /\bwhite house\b|\bpotus\b/i, code: "US", weight: "very_strong", label: "White_House" },
  { re: /\bus congress\b|\bu\.s\. congress\b|\bunited states congress\b/i, code: "US", weight: "very_strong", label: "US_Congress" },
  { re: /\bfbi\b|\bfederal bureau of investigation\b/i, code: "US", weight: "very_strong", label: "FBI" },
  { re: /\bpentagon\b|\bdepartment of (defense|justice|state)\b/i, code: "US", weight: "very_strong", label: "US_federal" },
  { re: /\bfederal reserve\b|\bsec\b(?=[\s,.]|filing)/i, code: "US", weight: "very_strong", label: "US_regulator" },
  { re: /\bdowning street\b/i, code: "UK", weight: "very_strong", label: "Downing_Street" },
  { re: /\buk parliament\b|\bhouses? of parliament\b|\bwestminster\b/i, code: "UK", weight: "very_strong", label: "UK_Parliament" },
  { re: /\bn\.?h\.?s\.?\b(?:\s+england)?\b|\bnational health service\b/i, code: "UK", weight: "very_strong", label: "NHS" },
  { re: /\bbank of england\b/i, code: "UK", weight: "very_strong", label: "BoE" },
  { re: /\brcmp\b|\broyal canadian mounted police\b/i, code: "CA", weight: "very_strong", label: "RCMP" },
  { re: /\bparliament of canada\b|\bparliament hill\b/i, code: "CA", weight: "very_strong", label: "Parliament_Canada" },
  { re: /\bbank of canada\b/i, code: "CA", weight: "very_strong", label: "Bank_of_Canada" },
  { re: /\bontario (government|premier|legislature)\b/i, code: "CA", weight: "very_strong", label: "Ontario_gov" },
  { re: /\baustralian federal police\b|\bafp\b(?=[\s,.]|charg)/i, code: "AU", weight: "very_strong", label: "AFP" },
  { re: /\baustralian parliament\b|\bparliament house\b.*\bcanberra\b|\bcanberra\b.*\b(federal|government|parliament)\b/i, code: "AU", weight: "very_strong", label: "AU_Parliament" },
  { re: /\breserve bank of australia\b/i, code: "AU", weight: "very_strong", label: "RBA" },
];

const LOCATION_STRONG: { re: RegExp; code: string; label: string }[] = [
  { re: /\bin singapore\b|\bsingapore (election|government|parliament|court)\b/i, code: "SG", label: "loc:Singapore" },
  { re: /\bin (washington|new york|california|texas|florida|chicago|boston|los angeles)\b/i, code: "US", label: "loc:US_city" },
  { re: /\bin (london|manchester|birmingham|edinburgh|cardiff|belfast)\b/i, code: "UK", label: "loc:UK_city" },
  { re: /\bin (ottawa|toronto|vancouver|montreal|calgary)\b/i, code: "CA", label: "loc:CA_city" },
  { re: /\bin (canberra|sydney|melbourne|brisbane|perth)\b/i, code: "AU", label: "loc:AU_city" },
  { re: /\bstrait of hormuz\b|\bpersian gulf\b|\bhormuz\b/i, code: "INTL", label: "loc:Hormuz" },
  { re: /\bin ontario\b|\bontario government\b/i, code: "CA", label: "loc:Ontario" },
];

const INTL_EVENTS = [
  /\bstrait of hormuz\b/i,
  /\biranian? (tanker|strike|missile|guard)\b/i,
  /\bunited nations\b|\bun security council\b/i,
  /\bnato\b/i,
  /\bceasefire\b|\binvasion of\b/i,
  /\bworld bank\b|\bimf\b|\bopec\b/i,
  /\bg7\b|\bg20\b/i,
  /\bpandemic\b/i,
  /\bearthquake\b|\btsunami\b|\bhurricane\b|\btyphoon\b/i,
];

/**
 * Motorsport / F1-style events: classify by EVENT VENUE, not driver/team nationality.
 * Target-desk GPs map to US/UK/CA/AU; other venues → INTL (with venue as secondary signal).
 */
const F1_VENUE_EVENTS: { re: RegExp; code: string; label: string; intl?: boolean }[] = [
  { re: /\b(british|great britain|silverstone)\s+(grand prix|gp)\b|\bgrand prix\b.*\b(silverstone|britain)\b/i, code: "UK", label: "f1:British_GP" },
  { re: /\bcanadian\s+(grand prix|gp)\b|\bgrand prix\b.*\b(montreal|circuit gilles)\b/i, code: "CA", label: "f1:Canadian_GP" },
  { re: /\baustralian\s+(grand prix|gp)\b|\bgrand prix\b.*\b(albert park|melbourne)\b/i, code: "AU", label: "f1:Australian_GP" },
  { re: /\b(united states|us|miami|austin|las vegas|cota)\s+(grand prix|gp)\b|\bgrand prix\b.*\b(austin|miami|las vegas|circuit of the americas)\b/i, code: "US", label: "f1:US_GP" },
  // Non-target / classic international venues → INTL
  { re: /\bitalian\s+(grand prix|gp)\b|\bgrand prix\b.*\b(monza|imola)\b|\bat monza\b/i, code: "INTL", label: "f1:Italian_GP", intl: true },
  { re: /\bmonaco\s+(grand prix|gp)\b|\bgrand prix\b.*\bmonaco\b/i, code: "INTL", label: "f1:Monaco_GP", intl: true },
  { re: /\b(belgian|spa)\s+(grand prix|gp)\b|\bgrand prix\b.*\bspa(-francorchamps)?\b/i, code: "INTL", label: "f1:Belgian_GP", intl: true },
  { re: /\b(dutch|netherlands)\s+(grand prix|gp)\b|\bgrand prix\b.*\bzandvoort\b/i, code: "INTL", label: "f1:Dutch_GP", intl: true },
  { re: /\b(spanish|spain)\s+(grand prix|gp)\b|\bgrand prix\b.*\b(barcelona|catalunya)\b/i, code: "INTL", label: "f1:Spanish_GP", intl: true },
  { re: /\b(japanese|japan)\s+(grand prix|gp)\b|\bgrand prix\b.*\bsuzuka\b/i, code: "INTL", label: "f1:Japanese_GP", intl: true },
  { re: /\b(saudi|bahrain|abu dhabi|qatar|azerbaijan|singapore|hungarian|austria|styrian|emilia)\s+(grand prix|gp)\b/i, code: "INTL", label: "f1:intl_GP", intl: true },
  // Generic F1 race without target venue — still international championship event
  { re: /\bformula\s*1\b|\bf1\b(?=[\s:].*\b(grand prix|gp|qualifying|race)\b)|\b(grand prix)\b.*\b(mercedes|ferrari|red bull|mclaren|formula)\b/i, code: "INTL", label: "f1:championship", intl: true },
];

/** True when text is clearly an F1/GP race story (venue rules apply). */
export function isInternationalMotorsportEvent(text: string) {
  return F1_VENUE_EVENTS.some((v) => v.re.test(text)) || /\bformula\s*1\b|\bgrand prix\b/i.test(text);
}

/**
 * Domestic league / cup competitions — EVENT jurisdiction by competition, not feed.
 * UEFA / continental cups are INTERNATIONAL (not the home desk of participating clubs).
 */
const SPORT_COMPETITION_EVENTS: { re: RegExp; code: string; label: string }[] = [
  { re: /\bchampions league\b|\beuropa league\b|\bconference league\b|\buefa\b/i, code: "INTL", label: "sport:UEFA_intl" },
  { re: /\bworld cup\b|\beuros\b|\beuropean championship\b/i, code: "INTL", label: "sport:intl_football" },
  { re: /\bpremier league\b|\bepl\b|\bfa cup\b|\bcarabao cup\b|\bwomen.?s super league\b|\bwsl\b/i, code: "UK", label: "sport:UK_football" },
  { re: /\b(arsenal|chelsea|tottenham|liverpool|manchester united|manchester city|west ham)\b/i, code: "UK", label: "sport:UK_club" },
  { re: /\b(nfl|nba|mlb)\b|\bsuper bowl\b|\bworld series\b/i, code: "US", label: "sport:US_league" },
  { re: /\b(afl|nrl|a-league)\b/i, code: "AU", label: "sport:AU_league" },
  { re: /\bcfl\b|\bhockey night in canada\b/i, code: "CA", label: "sport:CA_league" },
];

const NON_TARGET = [
  { re: /\bsingapore\b/i, code: "SG" },
  { re: /\bindia\b|\bdelhi\b|\bmumbai\b/i, code: "IN" },
  { re: /\bchina\b|\bbeijing\b|\bshanghai\b/i, code: "CN" },
  { re: /\bjapan\b|\btokyo\b/i, code: "JP" },
  { re: /\biran\b|\btehran\b/i, code: "IR" },
  { re: /\bisrael\b|\bgaza\b/i, code: "IL" },
  { re: /\bukraine\b|\bkyiv\b/i, code: "UA" },
  { re: /\brussia\b|\bmoscow\b/i, code: "RU" },
  { re: /\bgermany\b|\bberlin\b/i, code: "DE" },
  { re: /\bfrance\b|\bparis\b/i, code: "FR" },
  { re: /\bitaly\b|\bitalian\b|\bmilan\b|\brome\b/i, code: "IT" },
  { re: /\bnigeria\b|\blagos\b/i, code: "NG" },
];

const WEIGHT = { very_strong: 10, strong: 5, weak: 1 } as const;

function addHit(map: Map<string, WeightedHit>, code: string, weight: CountryEvidence["weight"], signal: string) {
  const cur = map.get(code) || { code, score: 0, evidence: [] };
  cur.score += WEIGHT[weight];
  cur.evidence.push({ signal, weight, country: code });
  map.set(code, cur);
}

/**
 * Classify by EVENT jurisdiction/location — publisher/feed are weak only.
 */
export function classifyStoryCountry(input: {
  title: string;
  description?: string;
  body?: string;
  sourceUrl?: string;
  sourceCountryHint?: string;
}): GeoResult {
  const title = input.title || "";
  const desc = input.description || "";
  const body = (input.body || "").slice(0, 4000);
  // Prefer title+lead for event location; body is supporting only
  const eventText = `${title}\n${desc}`;
  const full = `${eventText}\n${body}`;
  const hits = new Map<string, WeightedHit>();
  const countriesInvolved = new Set<string>();

  // 0) Motorsport / F1 — EVENT VENUE first (never driver/team nationality, never publisher)
  let f1VenueHit: (typeof F1_VENUE_EVENTS)[number] | null = null;
  for (const v of F1_VENUE_EVENTS) {
    if (v.re.test(eventText) || v.re.test(title)) {
      f1VenueHit = v;
      break;
    }
  }
  if (f1VenueHit) {
    addHit(hits, f1VenueHit.code, "very_strong", f1VenueHit.label);
    countriesInvolved.add(f1VenueHit.code);
    // Driver/team nationalities are secondary only — do not let them become primary
    for (const t of [
      { re: /\bcanadian\b|\bcanada\b/i, code: "CA" },
      { re: /\bbritish\b|\bengland\b|\buk\b/i, code: "UK" },
      { re: /\baustralian\b|\baustralia\b/i, code: "AU" },
      { re: /\bamerican\b|\bunited states\b|\bu\.s\./i, code: "US" },
    ]) {
      if (t.re.test(full) && t.code !== f1VenueHit.code) {
        addHit(hits, t.code, "weak", `f1_participant:${t.code}`);
        countriesInvolved.add(t.code);
      }
    }
  }

  // 0b) Domestic leagues / clubs — competition desk before publisher feed
  if (!f1VenueHit) {
    for (const s of SPORT_COMPETITION_EVENTS) {
      if (s.re.test(eventText) || s.re.test(title)) {
        addHit(hits, s.code, "very_strong", s.label);
        countriesInvolved.add(s.code);
        break;
      }
    }
  }

  // 1) Entity jurisdiction (very strong) — title/desc first
  // Skip nationality entities that would steal primary from an F1 venue
  for (const e of ENTITY_MAP) {
    if (f1VenueHit && (e.code === "CA" || e.code === "US" || e.code === "UK" || e.code === "AU")) {
      // Still record as weak secondary if present, but not very_strong
      if (e.re.test(eventText) || e.re.test(full)) {
        addHit(hits, e.code, "weak", `entity_secondary:${e.label}`);
        countriesInvolved.add(e.code);
      }
      continue;
    }
    if (e.re.test(eventText) || e.re.test(full)) {
      addHit(hits, e.code, e.weight, e.label);
      countriesInvolved.add(e.code);
    }
  }

  // 2) Physical / named locations (strong / very_strong for Singapore etc.)
  for (const loc of LOCATION_STRONG) {
    if (loc.re.test(eventText)) {
      const w: CountryEvidence["weight"] = loc.code === "SG" || loc.code === "INTL" ? "very_strong" : "strong";
      addHit(hits, loc.code, w, loc.label);
      countriesInvolved.add(loc.code);
    }
  }

  // 3) Target-country lexical (strong if in title, weaker in body)
  // For F1 venue events, nationality adjectives in title are weak only (driver/team).
  const targetLex: { code: V2TargetCountry; titleRes: RegExp[]; bodyRes: RegExp[] }[] = [
    {
      code: "US",
      titleRes: [/\bunited states\b/i, /\bu\.s\./i, /\bamerican\b/i, /\bwashington\b/i],
      bodyRes: [/\bcongress\b/i, /\bsenate\b/i, /\bnba\b|\bnfl\b|\bmlb\b/i],
    },
    {
      code: "UK",
      titleRes: [/\bunited kingdom\b/i, /\bbritain\b|\bbritish\b/i, /\bengland\b/i, /\blondon\b/i],
      bodyRes: [/\bscotland\b|\bwales\b/i, /\bpremier league\b/i],
    },
    {
      code: "CA",
      titleRes: [/\bcanada\b|\bcanadian\b/i, /\botta?wa\b/i, /\btoronto\b/i],
      bodyRes: [/\bontario\b|\balberta\b|\bquebec\b/i],
    },
    {
      code: "AU",
      titleRes: [/\baustralia\b|\baustralian\b/i, /\bcanberra\b/i, /\bsydney\b|\bmelbourne\b/i],
      bodyRes: [/\bafl\b|\bnrl\b/i],
    },
  ];
  for (const t of targetLex) {
    for (const re of t.titleRes) {
      if (re.test(title) || re.test(desc)) {
        const w: CountryEvidence["weight"] =
          f1VenueHit && t.code !== f1VenueHit.code ? "weak" : "strong";
        addHit(hits, t.code, w, `lex_title:${re.source.slice(0, 24)}`);
        countriesInvolved.add(t.code);
      }
    }
    for (const re of t.bodyRes) {
      if (re.test(full) && !re.test(eventText)) {
        addHit(hits, t.code, "weak", `lex_body:${re.source.slice(0, 24)}`);
      }
    }
  }

  // 4) International event patterns
  const intlHits = INTL_EVENTS.filter((re) => re.test(eventText) || re.test(full));
  if (intlHits.length) {
    addHit(hits, "INTL", "very_strong", `intl_event:${intlHits.length}`);
    countriesInvolved.add("INTL");
  }

  // 5) Non-target countries in event text
  for (const nt of NON_TARGET) {
    if (nt.re.test(eventText)) {
      addHit(hits, nt.code, "strong", `non_target:${nt.code}`);
      countriesInvolved.add(nt.code);
    }
  }

  // 6) Weak: publisher / feed hint — ONLY if no strong/very_strong event evidence yet
  const strongScore = [...hits.values()].reduce((a, h) => {
    const s = h.evidence.filter((e) => e.weight !== "weak").reduce((x, e) => x + WEIGHT[e.weight], 0);
    return Math.max(a, s);
  }, 0);

  if (strongScore === 0 && input.sourceCountryHint) {
    const hint = input.sourceCountryHint.toUpperCase();
    const mapped =
      hint === "GB" || hint === "UK" ? "UK" : hint === "US" || hint === "USA" ? "US" : hint === "CA" ? "CA" : hint === "AU" ? "AU" : null;
    if (mapped) {
      addHit(hits, mapped, "weak", `publisher_hint:${mapped}`);
    }
  }

  // Special: British PM *commenting* on Hormuz / Iran — INTL primary, UK secondary
  if (
    /\b(strait of hormuz|iran|iranian)\b/i.test(eventText) &&
    /\b(starmer|sunak|british (pm|prime minister)|uk (pm|prime minister)|downing street)\b/i.test(full)
  ) {
    addHit(hits, "INTL", "very_strong", "intl:Hormuz_with_UK_comment");
    addHit(hits, "UK", "strong", "involved:UK_comment");
    countriesInvolved.add("INTL");
    countriesInvolved.add("UK");
  }

  // US company / Canadian factory pattern
  if (/\b(factory|plant|facility)\b/i.test(eventText) && /\bcanada\b|\bcanadian\b|\bontario\b/i.test(eventText)) {
    addHit(hits, "CA", "strong", "ops_location:CA");
    if (/\b(u\.?s\.?|american|united states)\b.*\b(company|firm|corp)/i.test(eventText) || /\b(company|firm|corp).*\b(u\.?s\.?|american)\b/i.test(eventText)) {
      addHit(hits, "US", "strong", "company_hq:US");
    }
  }

  const ranked = [...hits.values()].sort((a, b) => b.score - a.score);
  if (!ranked.length) {
    return {
      primary: "OTHER",
      secondary: [],
      international: false,
      confidence: "low",
      signals: ["no_clear_event_geo"],
      reason: "no_clear_event_geo",
      evidence: [],
      countriesInvolved: [],
    };
  }

  const top = ranked[0];
  const second = ranked[1];
  const evidence = ranked.flatMap((h) => h.evidence).slice(0, 12);
  const hasVeryStrong = top.evidence.some((e) => e.weight === "very_strong");
  const hasStrong = top.evidence.some((e) => e.weight === "strong" || e.weight === "very_strong");

  // Weak-only top → low confidence, do not force target market
  const topStrongPts = top.evidence
    .filter((e) => e.weight !== "weak")
    .reduce((a, e) => a + WEIGHT[e.weight], 0);
  if (topStrongPts === 0) {
    return {
      primary: "OTHER",
      secondary: [],
      international: false,
      confidence: "low",
      signals: top.evidence.map((e) => e.signal),
      reason: "weak_evidence_only",
      evidence,
      countriesInvolved: [...countriesInvolved],
    };
  }

  // Singapore / other non-target as primary when they win
  if (top.code === "SG") {
    return {
      primary: "SG",
      secondary: [],
      international: false,
      confidence: hasVeryStrong ? "high" : "medium",
      signals: top.evidence.map((e) => e.signal),
      reason: "event_in_singapore",
      evidence,
      countriesInvolved: [...countriesInvolved],
    };
  }

  if (top.code === "INTL" || (intlHits.length && topStrongPts < WEIGHT.very_strong + WEIGHT.strong && countriesInvolved.has("INTL"))) {
    const secondary = ranked
      .filter((h) => h.code !== "INTL" && V2_TARGET_COUNTRIES.includes(h.code as V2TargetCountry))
      .slice(0, 3)
      .map((h) => h.code);
    return {
      primary: "INTL",
      secondary,
      international: true,
      confidence: hasVeryStrong ? "high" : "medium",
      signals: top.evidence.map((e) => e.signal),
      reason: "international_event",
      evidence,
      countriesInvolved: [...countriesInvolved],
    };
  }

  // Non-target country wins (IR, CN, etc.) without intl exception
  if (!V2_TARGET_COUNTRIES.includes(top.code as V2TargetCountry) && top.code !== "INTL") {
    // If also major intl + target involved, prefer INTL
    if (intlHits.length >= 1 && ranked.some((h) => V2_TARGET_COUNTRIES.includes(h.code as V2TargetCountry) && h.score >= WEIGHT.strong)) {
      const secondary = ranked
        .filter((h) => V2_TARGET_COUNTRIES.includes(h.code as V2TargetCountry))
        .slice(0, 3)
        .map((h) => h.code);
      return {
        primary: "INTL",
        secondary,
        international: true,
        confidence: "medium",
        signals: [`non_target:${top.code}`, "intl_with_target"],
        reason: "intl_with_non_target_theater",
        evidence,
        countriesInvolved: [...countriesInvolved],
      };
    }
    return {
      primary: "OTHER",
      secondary: [],
      international: false,
      confidence: hasStrong ? "high" : "medium",
      signals: top.evidence.map((e) => e.signal),
      reason: `non_target_primary:${top.code}`,
      evidence,
      countriesInvolved: [...countriesInvolved],
    };
  }

  const confidence: GeoResult["confidence"] = hasVeryStrong
    ? "high"
    : top.score >= 8 && (!second || top.score - second.score >= 3)
      ? "high"
      : top.score >= 5
        ? "medium"
        : "low";

  const secondary = ranked
    .filter((h) => h.code !== top.code && h.score >= WEIGHT.strong)
    .map((h) => h.code)
    .slice(0, 4);

  return {
    primary: top.code as V2TargetCountry,
    secondary,
    international: false,
    confidence,
    signals: top.evidence.map((e) => e.signal).slice(0, 6),
    reason: `event_geo:${top.code}:${top.score}`,
    evidence,
    countriesInvolved: [...countriesInvolved],
  };
}

export function passesCountryFilter(geo: GeoResult) {
  if (geo.primary === "OTHER" || geo.primary === "SG") return false;
  if (geo.primary === "INTL") return geo.international === true;
  return V2_TARGET_COUNTRIES.includes(geo.primary as V2TargetCountry);
}
