/**
 * Independent article plan from the fact graph — before prose generation.
 */

import type { AtomicFact } from "./facts";
import type { ExpressionFingerprint } from "./originality";

export type ArticlePlan = {
  ledeFocus: string;
  section2: string;
  section3: string;
  section4: string;
  section5: string;
  factIdsBySection: {
    lede: string[];
    section2: string[];
    section3: string[];
    section4: string[];
    section5: string[];
  };
  progressionSignature: string[];
  replanned: boolean;
  similarityToSources: number;
};

function factFocus(f: AtomicFact): string {
  return [f.subject, f.predicate, f.object.split(/\s+/).slice(0, 4).join(" ")]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sigTokens(focus: string): string[] {
  return focus.split(/\s+/).filter((w) => w.length > 2).slice(0, 6);
}

function jaccard(a: string[], b: string[]): number {
  const A = new Set(a);
  const B = new Set(b);
  let o = 0;
  for (const x of A) if (B.has(x)) o += 1;
  return o / (A.size + B.size - o || 1);
}

function pick(facts: AtomicFact[], role: AtomicFact["role"], n: number): AtomicFact[] {
  return facts.filter((f) => f.role === role).slice(0, n);
}

function multiFirst(facts: AtomicFact[]): AtomicFact[] {
  return [...facts].sort((a, b) => {
    const ms = (b.sourceIds.length >= 2 ? 1 : 0) - (a.sourceIds.length >= 2 ? 1 : 0);
    if (ms !== 0) return ms;
    return b.confidence - a.confidence;
  });
}

/** Build plan from fact roles — not source paragraph order. */
export function buildArticlePlan(facts: AtomicFact[], variant: 0 | 1 | 2 = 0): ArticlePlan {
  const ordered = multiFirst(facts);
  const core = pick(ordered, "core", 6);
  const detail = pick(ordered, "detail", 6);
  const status = pick(ordered, "status", 4);
  const context = pick(ordered, "context", 4);
  const uncertainty = pick(ordered, "uncertainty", 3);

  // Variants rotate which supporting buckets follow the lede so we can replan away from source order
  const buckets =
    variant === 0
      ? [core, detail, status, context, uncertainty]
      : variant === 1
        ? [core, status, detail, uncertainty, context]
        : [core, context.slice(0, 2).concat(detail), status, detail, uncertainty];

  const ledeFacts = buckets[0].slice(0, 2);
  const s2 = buckets[1].slice(0, 3);
  const s3 = buckets[2].slice(0, 3);
  const s4 = buckets[3].slice(0, 3);
  const s5 = buckets[4].slice(0, 2);

  const describe = (fs: AtomicFact[], fallback: string) =>
    fs.length ? fs.map(factFocus).join("; ") : fallback;

  const progressionSignature = [ledeFacts, s2, s3, s4, s5]
    .map((fs) => sigTokens(describe(fs, "none")).join(" "))
    .filter(Boolean);

  return {
    ledeFocus: describe(ledeFacts, "central verified development from multi-supported CORE"),
    section2: describe(s2, "most consequential confirmed details"),
    section3: describe(s3, "response / status / implications"),
    section4: describe(s4, "necessary context"),
    section5: describe(s5, "remaining uncertainty"),
    factIdsBySection: {
      lede: ledeFacts.map((f) => f.id),
      section2: s2.map((f) => f.id),
      section3: s3.map((f) => f.id),
      section4: s4.map((f) => f.id),
      section5: s5.map((f) => f.id),
    },
    progressionSignature,
    replanned: variant > 0,
    similarityToSources: 0,
  };
}

/** Compare plan progression to source fingerprints; high similarity → replan. */
export function planSimilarityToFingerprints(
  plan: ArticlePlan,
  fingerprints: ExpressionFingerprint[],
): number {
  if (!fingerprints.length || !plan.progressionSignature.length) return 0;
  let best = 0;
  for (const fp of fingerprints) {
    const prog = fp.paragraphProgression || [];
    if (!prog.length) continue;
    let hits = 0;
    const n = Math.min(plan.progressionSignature.length, prog.length);
    for (let i = 0; i < n; i++) {
      const a = plan.progressionSignature[i].split(/\s+/);
      const b = prog[i].split(/\s+/);
      if (jaccard(a, b) >= 0.45) hits += 1;
    }
    best = Math.max(best, n ? hits / n : 0);
  }
  return best;
}

/**
 * Build plan; if progression mirrors a source fingerprint, replan up to 2 variants.
 */
export function buildIndependentArticlePlan(
  facts: AtomicFact[],
  fingerprints: ExpressionFingerprint[] = [],
): ArticlePlan {
  let plan = buildArticlePlan(facts, 0);
  let sim = planSimilarityToFingerprints(plan, fingerprints);
  plan.similarityToSources = sim;

  if (sim >= 0.45) {
    for (const v of [1, 2] as const) {
      const next = buildArticlePlan(facts, v);
      const nextSim = planSimilarityToFingerprints(next, fingerprints);
      next.similarityToSources = nextSim;
      next.replanned = true;
      if (nextSim < sim) {
        plan = next;
        sim = nextSim;
      }
      if (sim < 0.45) break;
    }
  }
  return plan;
}
