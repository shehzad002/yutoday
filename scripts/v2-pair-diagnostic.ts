/**
 * Diagnostic batch for same-event pair precision.
 * Small discover/research caps. Optionally skip AI write.
 *
 *   npx tsx scripts/v2-pair-diagnostic.ts
 *   npx tsx scripts/v2-pair-diagnostic.ts --write
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { runV2Pipeline } from "../src/lib/v2/pipeline";
import { v2StoreRoot } from "../src/lib/v2/store";

function loadEnvFiles() {
  for (const file of [".env.v2.tmp", ".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (!match || process.env[match[1].trim()]) continue;
      process.env[match[1].trim()] = match[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

function arg(name: string, fallback: number) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  return Number(hit.split("=")[1]);
}

async function main() {
  loadEnvFiles();
  delete process.env.VERCEL;
  process.env.V2_DRY_RUN = "true";
  process.env.V2_AUTO_PUBLISH = "false";
  process.env.V2_FULL_PUBLISHER_FEEDS = "true";
  delete process.env.V2_ALLOW_DESK_COMPILE;

  const skipWrite = !process.argv.includes("--write");
  const maxDiscover = arg("max-discover", 400);
  const maxResearch = arg("max-research", 25);

  console.log("[v2-pair-diagnostic] start", { maxDiscover, maxResearch, skipWrite });

  const stats = await runV2Pipeline({
    maxDiscover,
    maxResearch,
    skipWrite,
  });

  const root = v2StoreRoot();
  const dirs = ["clusters", "hold", "rejected"].map((d) => join(root, d));
  const pairs: Array<Record<string, unknown>> = [];
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (!f.endsWith(".json") || f.startsWith("draft_")) continue;
      const c = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const se = c.sameEventPairs;
      if (!Array.isArray(se) || !se.length) continue;
      for (const p of se) {
        pairs.push({
          clusterId: c.clusterId,
          title: c.title,
          country: c.primaryCountry,
          category: c.categoryHint,
          rejectReason: c.rejectReason,
          rejectDetail: c.rejectDetail,
          pairOk: p.ok,
          pairKind: p.pairKind || "unknown",
          confidence: p.confidence,
          evidence: p.evidence,
          conflicts: p.conflicts,
          reason: p.reason,
          titleA: p.titleA,
          titleB: p.titleB,
        });
      }
    }
  }

  const mergePairs = pairs.filter((p) => p.pairKind === "vs_anchor");
  const pass = mergePairs.filter((p) => p.pairOk);
  const reject = mergePairs.filter((p) => !p.pairOk);
  const report = {
    stats,
    pairSummary: {
      allPairRecords: pairs.length,
      mergePairsAttempted: mergePairs.length,
      sameEventPass: pass.length,
      sameEventReject: reject.length,
      researchMore: stats.researchMoreHolds,
      researched: stats.researched,
      drafts: stats.drafts,
      ready: stats.ready,
      published: stats.published,
      twoSourceOk: (stats.notes || []).find((n: string) => String(n).includes("two_source_ok")),
    },
    mergePairs: mergePairs.slice(0, 60),
    sampleAllPairs: pairs.slice(0, 40),
  };

  const outDir = join(root, "reports");
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "pair-diagnostic.json");
  writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log("[v2-pair-diagnostic] stats", stats);
  console.log("[v2-pair-diagnostic] pairs", report.pairSummary);
  console.log("[v2-pair-diagnostic] wrote", outPath);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
