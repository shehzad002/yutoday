/**
 * Replay fact-graph recall on the diagnosed 19 packets using saved passages.
 * STOP BEFORE WRITING.
 *
 * Run: npx tsx scripts/v2-fact-recall-replay.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "fs";
import { join } from "path";
import { buildEventObject } from "../src/lib/v2/event";
import { buildAtomicFacts } from "../src/lib/v2/facts";
import type { SourceTier } from "../src/lib/v2/types";

const HUMAN_GOLD = new Set([
  "c_0e34c20daf456854", // Hurricane
  "c_370b1b3cad997297", // Charles/Harry
  "c_45727b9a5ed386a3", // South Park Emmy
  "c_6225a89410957630", // Ellen Burstyn
  "c_76f5dafecd1db5eb", // Pochettino deal
  "c_f942985c48da96e8", // Lawes
]);

function main() {
  const diagDir = join(process.cwd(), "growth/v2/fact-recall-diagnose");
  const outDir = join(process.cwd(), "growth/v2/fact-recall-replay");
  mkdirSync(outDir, { recursive: true });

  const files = readdirSync(diagDir).filter((f) => f.startsWith("c_") && f.endsWith(".json"));
  const rows: Record<string, unknown>[] = [];
  let goldRecovered = 0;
  let goldTotal = 0;
  let multiCoreFacts = 0;
  let suspectFalse = 0;
  let graphValid = 0;

  for (const f of files) {
    const d = JSON.parse(readFileSync(join(diagDir, f), "utf8"));
    if (!d.researchOk || !d.passagesA?.length || !d.passagesB?.length) {
      rows.push({
        clusterId: d.clusterId,
        title: d.title,
        skipped: true,
        reason: d.failure || "no_passages",
        humanGold: HUMAN_GOLD.has(d.clusterId),
      });
      continue;
    }

    const cleanBySource = [
      {
        url: d.sourceA.url,
        tier: "B" as SourceTier,
        paras: d.passagesA,
        title: d.title,
      },
      {
        url: d.sourceB.url,
        tier: "B" as SourceTier,
        paras: d.passagesB,
        title: d.title,
      },
    ];

    const entities = (d.title.match(/\b[A-Z][A-Za-z0-9]*(?:\s+[A-Z][A-Za-z0-9]*)*\b/g) || [])
      .filter((x: string) => x.length > 2 && !/^(The|A|An|And|For|With)$/.test(x))
      .slice(0, 12);

    const event = buildEventObject({
      clusterId: d.clusterId,
      title: d.title,
      country: "US",
      countryConfidence: "medium",
      countryReason: "replay",
      sourcesUsed: [
        { url: d.sourceA.url, name: "A", tier: "B" },
        { url: d.sourceB.url, name: "B", tier: "B" },
      ],
      cleanSnippetsBySource: cleanBySource,
      claims: [],
    });

    const health = event.factDominance?.factGraphHealth;
    const valid = Boolean(health?.factGraphValid || event.factSupport?.factGraphValid);
    if (valid) graphValid += 1;

    const facts = event.atomicFacts || [];
    const multiCore = facts.filter(
      (x) =>
        x.role === "core" &&
        x.sourceIds.length >= 2 &&
        x.entailment === "SUPPORTED" &&
        !x.entityAmbiguous &&
        (x.integrityConfidence ?? 0) >= 0.7 &&
        !x.conflicts?.length,
    );
    multiCoreFacts += multiCore.length;

    const audited = multiCore.map((x) => {
      const row = {
        claim: x.claim,
        subject: x.subject,
        predicate: x.predicate,
        object: x.object,
        evidence: (x.provenance || []).map((p) => ({
          url: p.sourceUrl,
          text: p.supportingText.slice(0, 220),
        })),
      };
      // Heuristic false flags
      if (/^jes\b|reported_figure|10-foot|President Donald Trump Sunday/i.test(x.claim)) suspectFalse += 1;
      if (/^Speaking\b|^Guardian\b|^Situated\b|^Neither\b|^Outstanding Animated/i.test(x.subject)) suspectFalse += 1;
      return row;
    });

    const isGold = HUMAN_GOLD.has(d.clusterId);
    if (isGold) {
      goldTotal += 1;
      if (multiCore.length >= 1 && valid) goldRecovered += 1;
    }

    const row = {
      clusterId: d.clusterId,
      title: d.title,
      humanGold: isGold,
      factGraphValid: valid,
      rejectionReason: health?.reason || event.factDominance?.reason,
      multiCoreCount: multiCore.length,
      multiCore: audited,
      allCore: facts.filter((x) => x.role === "core").map((x) => ({
        claim: x.claim,
        sources: x.sourceIds.length,
      })),
      recovered: isGold && multiCore.length >= 1 && valid,
    };
    rows.push(row);
    writeFileSync(join(outDir, f), JSON.stringify(row, null, 2));
    console.log(
      (row.recovered ? "RECOVERED" : valid ? "VALID" : "BLOCK") ,
      d.clusterId,
      isGold ? "GOLD" : "    ",
      `multiCore=${multiCore.length}`,
      health?.reason || event.factDominance?.reason,
    );
  }

  const summary = {
    packetsReplayed: rows.filter((r) => !(r as { skipped?: boolean }).skipped).length,
    factGraphValid: graphValid,
    humanGoldTotal: goldTotal,
    humanGoldRecovered: goldRecovered,
    goldRecall: goldTotal ? goldRecovered / goldTotal : 0,
    multiCoreFactsAudited: multiCoreFacts,
    suspectFalseHeuristic: suspectFalse,
    precisionProxy: multiCoreFacts ? (multiCoreFacts - suspectFalse) / multiCoreFacts : 1,
    rows: rows.map((r) => ({
      id: (r as { clusterId: string }).clusterId,
      gold: (r as { humanGold?: boolean }).humanGold,
      valid: (r as { factGraphValid?: boolean }).factGraphValid,
      recovered: (r as { recovered?: boolean }).recovered,
      multiCore: (r as { multiCoreCount?: number }).multiCoreCount,
      reason: (r as { rejectionReason?: string }).rejectionReason,
    })),
  };
  writeFileSync(join(outDir, "SUMMARY.json"), JSON.stringify(summary, null, 2));
  console.log("\n=== REPLAY SUMMARY ===");
  console.log(JSON.stringify(summary, null, 2));
}

main();
