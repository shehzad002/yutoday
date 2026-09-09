/**
 * Sufficient-facts gate — cheap, pre-AI.
 * Reject stories that only have a headline / rumor / "details emerging".
 */

const VAGUE = [
  /details (are )?(still )?(coming|emerging|unclear)/i,
  /developing story/i,
  /more to follow/i,
  /unconfirmed reports?/i,
  /social media (says|claims)/i,
  /rumou?rs? (swirl|circulate)/i,
];

export type FactsAssessment = {
  pass: boolean;
  score: number;
  hasWhat: boolean;
  hasWho: boolean;
  hasWhere: boolean;
  hasWhen: boolean;
  hasWhyOrHow: boolean;
  charCount: number;
  sentenceCount: number;
  reason?: string;
};

function countSentences(text: string) {
  return text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 40).length;
}

export function assessSufficientFacts(input: {
  title: string;
  snippets: string[];
}): FactsAssessment {
  const blob = [input.title, ...input.snippets].join("\n").replace(/\s+/g, " ").trim();
  const charCount = blob.length;
  const sentenceCount = countSentences(blob);

  if (VAGUE.some((re) => re.test(blob)) && charCount < 900) {
    return {
      pass: false,
      score: 15,
      hasWhat: false,
      hasWho: false,
      hasWhere: false,
      hasWhen: false,
      hasWhyOrHow: false,
      charCount,
      sentenceCount,
      reason: "vague_developing_language",
    };
  }

  const hasWhat = /\b(announc|cut|kill|die|win|lose|pass|block|sue|charge|arrest|launch|strike|hit|rise|fall|approve|reject|sign|fire|hire)\w*/i.test(
    blob,
  );
  const hasWho =
    /\b[A-Z][a-z]+ [A-Z][a-z]+\b/.test(input.title + " " + blob.slice(0, 400)) ||
    /\b(company|government|minister|president|police|court|agency|team)\b/i.test(blob);
  const hasWhere =
    /\b(in|at|near|from)\s+[A-Z][a-z]+/.test(blob) ||
    /\b(US|U\.S\.|UK|Canada|Australia|London|Washington|Sydney|Toronto|Ottawa)\b/.test(blob);
  const hasWhen =
    /\b(today|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}\s+\w+\s+20\d{2}|20\d{2})\b/i.test(
      blob,
    );
  const hasWhyOrHow =
    /\b(because|after|due to|amid|following|in response|as a result|caused by)\b/i.test(blob);

  const flags = [hasWhat, hasWho, hasWhere, hasWhen, hasWhyOrHow].filter(Boolean).length;
  let score = flags * 15;
  if (charCount >= 400) score += 10;
  if (charCount >= 800) score += 10;
  if (sentenceCount >= 4) score += 10;
  if (sentenceCount >= 7) score += 10;
  score = Math.min(100, score);

  // Need enough substance: multiple facets OR substantial text
  const pass =
    (flags >= 3 && charCount >= 280 && sentenceCount >= 2) ||
    (flags >= 2 && charCount >= 600 && sentenceCount >= 4);

  return {
    pass,
    score,
    hasWhat,
    hasWho,
    hasWhere,
    hasWhen,
    hasWhyOrHow,
    charCount,
    sentenceCount,
    reason: pass ? undefined : `flags=${flags} chars=${charCount} sentences=${sentenceCount}`,
  };
}
