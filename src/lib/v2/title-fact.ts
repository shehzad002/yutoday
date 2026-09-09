/**
 * Title ↔ confirmed fact consistency.
 * High-risk outcome verbs in the title must match the fact graph.
 */

import { HIGH_RISK_OUTCOME_VERBS, detectOutcomeConflicts } from "./same-event";
import type { AtomicFact } from "./facts";
import type { VerifiedFact } from "./event";

export type TitleFactCheck = {
  ok: boolean;
  reason?: string;
  titleClaims: string[];
  supportedClaims: string[];
  conflicts: string[];
  unsupportedHighRisk: string[];
};

function outcomesFromText(text: string): string[] {
  const keys = new Set<string>();
  for (const v of HIGH_RISK_OUTCOME_VERBS) {
    if (v.re.test(text)) keys.add(v.key);
  }
  return [...keys];
}

function factBlob(facts: Array<VerifiedFact | AtomicFact>): string {
  return facts
    .map((f) => {
      const subj = "subject" in f ? f.subject || "" : "";
      const pred = "predicate" in f ? f.predicate || "" : "";
      const obj = "object" in f ? f.object || "" : "";
      const claim = "claim" in f ? f.claim || "" : "";
      return `${subj} ${pred} ${obj} ${claim}`;
    })
    .join("\n");
}

/**
 * Every material high-risk claim in the title must be supported by confirmed facts
 * and must not contradict them.
 */
export function assessTitleFactConsistency(input: {
  title: string;
  confirmedFacts: Array<VerifiedFact | AtomicFact>;
  atomicFacts?: AtomicFact[];
}): TitleFactCheck {
  const title = input.title || "";
  const titleClaims = outcomesFromText(title);
  const facts = [...input.confirmedFacts, ...(input.atomicFacts || [])];
  const factText = factBlob(facts);
  const factClaims = outcomesFromText(factText);

  const conflicts = detectOutcomeConflicts(title, factText);
  for (const claim of titleClaims) {
    const opp = HIGH_RISK_OUTCOME_VERBS.find((v) => v.key === claim)?.opposite;
    if (opp && factClaims.includes(opp) && !factClaims.includes(claim)) {
      if (!conflicts.includes(`${claim}_vs_${opp}`)) conflicts.push(`${claim}_vs_${opp}`);
    }
  }

  const unsupportedHighRisk: string[] = [];
  for (const claim of titleClaims) {
    const supported =
      factClaims.includes(claim) ||
      facts.some((f) => {
        const pred = ("predicate" in f ? String(f.predicate || "") : "").toLowerCase();
        const claimStr = ("claim" in f ? String(f.claim || "") : "").toLowerCase();
        if (claim === "won") return /\bwon\b|victor|elected|triumph/.test(`${pred} ${claimStr}`);
        if (claim === "lost") return /\blost\b|defeat|falls behind/.test(`${pred} ${claimStr}`);
        if (claim === "died_or_killed") return /died|kill|murder/.test(`${pred} ${claimStr}`);
        if (claim === "pleaded_guilty") return /guilty|plea/.test(`${pred} ${claimStr}`);
        if (claim === "launched") return /launch|unveil|announc/.test(`${pred} ${claimStr}`);
        if (claim === "cuts") return /\bcut\b|reduc|slash/.test(`${pred} ${claimStr}`);
        if (claim === "raised") return /rais|surge|hike|doubl/.test(`${pred} ${claimStr}`);
        if (claim === "defeated") return /defeat|beat|score|dominat|won/.test(`${pred} ${claimStr}`);
        return pred.includes(claim) || claimStr.includes(claim);
      });
    if (!supported) unsupportedHighRisk.push(claim);
  }

  if (conflicts.length) {
    return {
      ok: false,
      reason: `HOLD_TITLE_FACT_CONTRADICTION:${conflicts.join("|")}`,
      titleClaims,
      supportedClaims: factClaims,
      conflicts,
      unsupportedHighRisk,
    };
  }

  if (unsupportedHighRisk.length) {
    return {
      ok: false,
      reason: `HOLD_TITLE_FACT_UNSUPPORTED:${unsupportedHighRisk.join("|")}`,
      titleClaims,
      supportedClaims: factClaims,
      conflicts,
      unsupportedHighRisk,
    };
  }

  return {
    ok: true,
    titleClaims,
    supportedClaims: factClaims,
    conflicts: [],
    unsupportedHighRisk: [],
  };
}

/** Build a short verified-outcomes block for the writer prompt. */
export function verifiedOutcomesForWriter(facts: Array<VerifiedFact | AtomicFact>): string[] {
  const blob = factBlob(facts);
  return outcomesFromText(blob);
}
