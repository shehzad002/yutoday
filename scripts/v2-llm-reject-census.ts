/**
 * Census of why proposed facts are rejected, across every cached extraction.
 * Answers "which stage is killing claims" with counts rather than anecdotes.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { verifyLlmFact } from "../src/lib/v2/llm-verify";
import type { LlmAtomicFact } from "../src/lib/v2/llm-extract";

const DIR = join(process.cwd(), "growth/v2/llm-cache");
const reasons = new Map<string, number>();
const predicateMisses = new Map<string, number>();
let total = 0;
let ok = 0;

for (const file of readdirSync(DIR).filter((f) => f.endsWith(".json"))) {
  const entry = JSON.parse(readFileSync(join(DIR, file), "utf8")) as {
    text: string;
    facts: LlmAtomicFact[];
  };
  // Older cache generations predate the family field and are never read by the
  // current extractor; counting them would misreport today's behaviour.
  if (!(entry.facts || []).some((f) => f.family)) continue;
  const paragraphs = entry.text.split("\n\n");
  for (const fact of entry.facts || []) {
    total += 1;
    const verdict = verifyLlmFact(fact, paragraphs);
    if (verdict.ok) {
      ok += 1;
      continue;
    }
    const bucket = verdict.reason.split(":")[0];
    reasons.set(bucket, (reasons.get(bucket) || 0) + 1);
    if (bucket === "predicate_outside_vocabulary") {
      const verb = fact.predicate.toLowerCase().trim();
      predicateMisses.set(verb, (predicateMisses.get(verb) || 0) + 1);
    }
  }
}

console.log(`proposed=${total} verified=${ok} (${((ok / total) * 100).toFixed(1)}%)\n`);
console.log("rejection reasons:");
for (const [reason, count] of [...reasons].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${String(count).padStart(4)}  ${reason}`);
}
console.log("\ntop out-of-vocabulary predicates:");
for (const [verb, count] of [...predicateMisses].sort((a, b) => b[1] - a[1]).slice(0, 30)) {
  console.log(`  ${String(count).padStart(3)}  ${verb}`);
}
