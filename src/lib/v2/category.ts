import { isCategorySlug } from "../categories";

const RULES: { category: string; patterns: RegExp[] }[] = [
  {
    category: "sports",
    patterns: [
      /\b(nfl|nba|mlb|nhl|premier league|afl|nrl|ufc|boxing|tennis|golf|formula 1|f1|world cup|olympics)\b/i,
      /\b(match|kickoff|touchdown|innings|knockout|fixture)\b/i,
    ],
  },
  {
    category: "politics",
    patterns: [
      /\b(election|congress|parliament|senator|mp\b|prime minister|president|white house|legislation|bill passed)\b/i,
    ],
  },
  {
    category: "business",
    patterns: [
      /\b(shares?|stock|earnings|ceo|layoffs?|merger|acquisition|ipo|inflation|gdp|interest rate)\b/i,
    ],
  },
  {
    category: "technology",
    patterns: [
      /\b(software|app|iphone|android|ai model|chip|cyber|startup|openai|google|apple|microsoft)\b/i,
    ],
  },
  {
    category: "health",
    patterns: [/\b(hospital|fda|cdc|nhs|vaccine|outbreak|disease|medical|doctor)\b/i],
  },
  {
    category: "science",
    patterns: [/\b(nasa|space|physics|biology|researcher|study finds|peer-reviewed)\b/i],
  },
  {
    category: "climate",
    patterns: [/\b(climate|emissions|wildfire|hurricane|flood|drought|net zero)\b/i],
  },
  {
    category: "entertainment",
    patterns: [/\b(hollywood|film|movie|oscar|grammy|netflix|celebrity|album|concert)\b/i],
  },
  {
    category: "world",
    patterns: [/\b(war|ceasefire|diplomat|united nations|nato|embassy)\b/i],
  },
];

/** Crime/courts → world (existing taxonomy has no crime slug). */
const CRIME = /\b(murder|trial|court|indictment|sentenced|jury|homicide|arrested|felony)\b/i;

export function classifyCategory(title: string, body: string, hint?: string): string {
  const text = `${title}\n${body}`;
  if (CRIME.test(text) && !/\b(tech|software|app|ai)\b/i.test(title)) {
    // Prefer world over technology for court stories
    return "world";
  }
  if (hint && isCategorySlug(hint) && hint !== "technology") {
    // trust sports/politics hints more
    if (hint === "sports" || hint === "politics" || hint === "business") return hint;
  }
  let best = { category: hint && isCategorySlug(hint) ? hint : "world", score: 0 };
  for (const rule of RULES) {
    let score = 0;
    for (const p of rule.patterns) if (p.test(text)) score += 1;
    if (score > best.score) best = { category: rule.category, score };
  }
  return best.category;
}

export function categorySanityCheck(category: string, title: string, body: string) {
  if (CRIME.test(`${title}\n${body}`) && category === "technology") {
    return { ok: false, suggested: "world", reason: "court_crime_not_technology" };
  }
  if (/\b(nfl|nba|premier league|afl)\b/i.test(title) && category === "technology") {
    return { ok: false, suggested: "sports", reason: "sports_not_technology" };
  }
  if (!isCategorySlug(category)) {
    return { ok: false, suggested: "world", reason: "unknown_category" };
  }
  return { ok: true, suggested: category };
}
