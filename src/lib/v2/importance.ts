import type { SourceTier } from "./types";
import { v2ImportanceThreshold } from "./config";

const POSITIVE: { re: RegExp; w: number }[] = [
  { re: /\b(election|congress|parliament|prime minister|president|senate|white house)\b/i, w: 12 },
  { re: /\b(federal|supreme court|verdict|indictment|sentenc)/i, w: 10 },
  { re: /\b(layoffs?|jobs? cut|restructur|bankrupt|merger|acquisition|ipo)\b/i, w: 10 },
  { re: /\b(interest rate|inflation|gdp|recession|central bank|federal reserve|rba|boe)\b/i, w: 12 },
  { re: /\b(cyber|data breach|hack|ransomware)\b/i, w: 8 },
  { re: /\b(launch|unveil|release).{0,40}\b(iphone|android|ai model|chip)\b/i, w: 8 },
  { re: /\b(hurricane|earthquake|wildfire|flood|evacuate)\b/i, w: 12 },
  { re: /\b(shooting|terror|hostage|mass casualt)\b/i, w: 14 },
  { re: /\b(championship|world cup|grand slam|super bowl|world series)\b/i, w: 8 },
  { re: /\b(fda|cdc|nhs|pandemic|outbreak|vaccine)\b/i, w: 10 },
  { re: /\b(billions?|\$\d|\£\d|\d+\s*percent)\b/i, w: 4 },
];

const NEGATIVE: { re: RegExp; w: number }[] = [
  { re: /\b(horoscope|quiz|recipe|celebrity couple|red carpet gossip)\b/i, w: 25 },
  { re: /\b(sponsored|partner content|advertorial|press release)\b/i, w: 20 },
  { re: /\b(you won'?t believe|shocking|goes viral|must[- ]see)\b/i, w: 15 },
  { re: /\b(local bake sale|neighborhood watch meeting|school fete)\b/i, w: 20 },
  { re: /\b(tips for|how to style|best outfits)\b/i, w: 12 },
  { re: /\b(rumor|rumour|allegedly unconfirmed|sources say without)\b/i, w: 8 },
  { re: /\bcommentary:|transfer centre live|transfer rumors?\b/i, w: 18 },
  { re: /\blive!|liveblog|live blog\b/i, w: 10 },
];

export function scoreImportance(input: {
  title: string;
  description?: string;
  sourceCount: number;
  bestTier: SourceTier;
  independentReputable: number;
}): number {
  const text = `${input.title}\n${input.description || ""}`;
  let score = 35;
  for (const { re, w } of POSITIVE) if (re.test(text)) score += w;
  for (const { re, w } of NEGATIVE) if (re.test(text)) score -= w;

  if (input.sourceCount >= 3) score += 10;
  else if (input.sourceCount >= 2) score += 6;
  if (input.independentReputable >= 2) score += 10;
  else if (input.independentReputable >= 1) score += 5;

  if (input.bestTier === "A") score += 12;
  else if (input.bestTier === "B") score += 8;
  else if (input.bestTier === "C") score += 3;
  else score -= 15;

  if ((input.title || "").length < 28) score -= 8;
  if (/^[A-Z0-9\s\-]{20,}$/.test(input.title || "")) score -= 10;

  return Math.max(0, Math.min(100, Math.round(score)));
}

export function passesImportance(score: number) {
  return score >= v2ImportanceThreshold();
}
