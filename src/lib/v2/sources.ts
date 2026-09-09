import type { SourceTier } from "./types";

type SourceRule = { pattern: RegExp; tier: SourceTier; name?: string };

/** Hostname / URL patterns for source quality tiers. */
const RULES: SourceRule[] = [
  // Tier A — primary / official
  { pattern: /\.gov(\.|$)/i, tier: "A" },
  { pattern: /\.gov\.uk$/i, tier: "A" },
  { pattern: /\.gc\.ca$/i, tier: "A" },
  { pattern: /\.gov\.au$/i, tier: "A" },
  { pattern: /parliament\./i, tier: "A" },
  { pattern: /whitehouse\.gov/i, tier: "A" },
  { pattern: /federalreserve\.gov/i, tier: "A" },
  { pattern: /sec\.gov/i, tier: "A" },
  { pattern: /justice\.gov/i, tier: "A" },
  { pattern: /court(s)?\./i, tier: "A" },
  { pattern: /supremecourt\.gov/i, tier: "A" },
  { pattern: /police\.|fire\./i, tier: "A" },
  { pattern: /nhs\.uk/i, tier: "A" },
  { pattern: /who\.int/i, tier: "A" },
  { pattern: /un\.org/i, tier: "A" },
  { pattern: /nasa\.gov/i, tier: "A" },
  { pattern: /noaa\.gov/i, tier: "A" },
  { pattern: /abs\.gov\.au/i, tier: "A" },
  { pattern: /rba\.gov\.au/i, tier: "A" },
  { pattern: /bankofengland\.co\.uk/i, tier: "A" },
  { pattern: /nba\.com|nfl\.com|mlb\.com|nhl\.com|premierleague\.com|nfl\.com/i, tier: "A" },
  { pattern: /formula1\.com|uefa\.com|fifa\.com/i, tier: "A" },
  { pattern: /apple\.com\/newsroom|openai\.com|anthropic\.com|microsoft\.com/i, tier: "A" },

  // Tier B — major established newsrooms
  { pattern: /reuters\.com/i, tier: "B" },
  { pattern: /apnews\.com|associatedpress\./i, tier: "B" },
  { pattern: /bbc\.(com|co\.uk)/i, tier: "B" },
  { pattern: /nytimes\.com/i, tier: "B" },
  { pattern: /washingtonpost\.com|wapo\.st/i, tier: "B" },
  { pattern: /wsj\.com/i, tier: "B" },
  { pattern: /ft\.com|financialtimes/i, tier: "B" },
  { pattern: /theguardian\.com/i, tier: "B" },
  { pattern: /bloomberg\.com/i, tier: "B" },
  { pattern: /cnn\.com/i, tier: "B" },
  { pattern: /nbcnews\.com|abcnews\.go\.com|cbsnews\.com/i, tier: "B" },
  { pattern: /npr\.org/i, tier: "B" },
  { pattern: /politico\.(com|eu)/i, tier: "B" },
  { pattern: /theatlantic\.com|newyorker\.com/i, tier: "B" },
  { pattern: /abc\.net\.au/i, tier: "B" },
  { pattern: /smh\.com\.au|theage\.com\.au|afr\.com/i, tier: "B" },
  { pattern: /news\.com\.au/i, tier: "B" },
  { pattern: /cbc\.ca|globalnews\.ca|theglobeandmail\.com/i, tier: "B" },
  { pattern: /ctvnews\.ca/i, tier: "B" },
  { pattern: /sky\.com|itv\.com|channel4\.com/i, tier: "B" },
  { pattern: /independent\.co\.uk|telegraph\.co\.uk/i, tier: "B" },
  { pattern: /aljazeera\.com/i, tier: "B" },
  { pattern: /nature\.com|science\.org|sciencemag/i, tier: "B" },

  // Tier C — established specialist / reputable local
  { pattern: /techcrunch\.com|theverge\.com|wired\.com|arstechnica\.com/i, tier: "C" },
  { pattern: /espn\.com|cbssports\.com|skysports\.com|foxsports/i, tier: "C" },
  { pattern: /athletic\.com|si\.com/i, tier: "C" },
  { pattern: /macrumors\.com|9to5mac\.com/i, tier: "C" },
  { pattern: /statnews\.com|fiercebiotech/i, tier: "C" },
  { pattern: /local|herald|tribune|gazette|chronicle/i, tier: "C" },
];

const LOW_PATTERNS = [
  /msn\.com\/.*\/ai-/i,
  /newsbreak\.com/i,
  /beforitsnews/i,
  /aggregator/i,
  / syndicat/i,
  /buzzfeed\./i,
  /clickhole/i,
  /theonion\./i,
];

export function hostFromUrl(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

const NAME_TIERS: { pattern: RegExp; tier: SourceTier }[] = [
  { pattern: /reuters/i, tier: "B" },
  { pattern: /\bap\b|associated press/i, tier: "B" },
  { pattern: /bbc/i, tier: "B" },
  { pattern: /new york times|nytimes/i, tier: "B" },
  { pattern: /washington post|wapo/i, tier: "B" },
  { pattern: /wall street journal|wsj/i, tier: "B" },
  { pattern: /financial times|\bft\b/i, tier: "B" },
  { pattern: /the guardian/i, tier: "B" },
  { pattern: /bloomberg/i, tier: "B" },
  { pattern: /\bcnn\b/i, tier: "B" },
  { pattern: /nbc news|abc news|cbs news/i, tier: "B" },
  { pattern: /\bnpr\b/i, tier: "B" },
  { pattern: /politico/i, tier: "B" },
  { pattern: /al jazeera/i, tier: "B" },
  { pattern: /abc\.net\.au|australian broadcasting/i, tier: "B" },
  { pattern: /sydney morning herald|the age|\bafr\b/i, tier: "B" },
  { pattern: /\bcbc\b|globe and mail|global news|ctv/i, tier: "B" },
  { pattern: /techcrunch|the verge|wired|arstechnica/i, tier: "C" },
  { pattern: /espn|sky sports|athletic/i, tier: "C" },
  { pattern: /axios/i, tier: "B" },
  { pattern: /los angeles times|la times/i, tier: "B" },
  { pattern: /new yorker/i, tier: "B" },
  { pattern: /the atlantic/i, tier: "B" },
  { pattern: /fox news/i, tier: "B" },
  { pattern: /usa today/i, tier: "B" },
  { pattern: /time magazine|\btime\b/i, tier: "B" },
  { pattern: /newsweek|the hill|axios/i, tier: "B" },
  { pattern: /variety|hollywood|deadline|hollywood hollywood|screen daily|screendaily/i, tier: "C" },
  { pattern: /9to5mac|macrumors|engadget|cnet|zdnet/i, tier: "C" },
  { pattern: /the nation|mother jones|propublica/i, tier: "C" },
  { pattern: /phys\.org|live science|space\.com|scientific american/i, tier: "C" },
  { pattern: /ign|eurogamer|polygon|kotaku/i, tier: "C" },
  { pattern: /nine\.com\.au|news\.com\.au|sky news|sky sports/i, tier: "C" },
  { pattern: /yahoo news|yahoo finance|yahoo\.com|^yahoo$/i, tier: "C" },
  { pattern: /podcasting\s*today|podcastingtoday/i, tier: "C" },
  { pattern: /thestreet|marketwatch|barron|the times|ft\.com/i, tier: "C" },
  { pattern: /\bguardian\b|telegraph|\bindependent\b/i, tier: "B" },
  { pattern: /manchester evening news|smh\.com\.au/i, tier: "C" },
  { pattern: /^bbc$/i, tier: "B" },
];

export function classifySourceTier(url: string, sourceName = ""): SourceTier {
  const hay = `${url} ${sourceName}`;
  if (LOW_PATTERNS.some((p) => p.test(hay))) return "LOW";

  // Google News / Apple News wrappers — trust the named publisher, not the host.
  const host = hostFromUrl(url);
  if (/news\.google\.|news\.yahoo\.|apple\.news/i.test(host) || !host) {
    for (const rule of NAME_TIERS) {
      if (rule.pattern.test(sourceName)) return rule.tier;
    }
  }

  for (const rule of RULES) {
    if (rule.pattern.test(hay)) return rule.tier;
  }
  for (const rule of NAME_TIERS) {
    if (rule.pattern.test(sourceName) || rule.pattern.test(hay)) return rule.tier;
  }
  // Unknown publishers default LOW — fail closed for evidence.
  return "LOW";
}

export function bestTier(tiers: SourceTier[]): SourceTier {
  if (tiers.includes("A")) return "A";
  if (tiers.includes("B")) return "B";
  if (tiers.includes("C")) return "C";
  return "LOW";
}

export function sourcePassesGate(best: SourceTier, independentBPlus: number) {
  if (best === "A") return true;
  if (best === "B" && independentBPlus >= 1) return true;
  // One established specialist/local outlet can clear the source gate;
  // importance + facts gates still apply.
  if (best === "C" && independentBPlus >= 1) return true;
  return false;
}
