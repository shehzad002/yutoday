/**
 * YuToday V2 dry-run — discovers, filters, researches, drafts.
 * NEVER publishes. NEVER flips KEEP_MODE. NEVER enables AUTO_PUBLISH.
 *
 * Usage:
 *   npx tsx scripts/v2-dry-run.ts
 *   npx tsx scripts/v2-dry-run.ts --max-discover=1200 --max-research=40
 *   npx tsx scripts/v2-dry-run.ts --fresh
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import { join } from "path";
import { runV2Pipeline } from "../src/lib/v2/pipeline";
import { listReadyDraftsSync, v2StoreRoot } from "../src/lib/v2/store";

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

function arg(name: string, fallback?: number) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  return Number(hit.split("=")[1]);
}

function archivePrevious() {
  const root = v2StoreRoot();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const archive = join(process.cwd(), "growth/v2/dry-run-archive", stamp);
  mkdirSync(archive, { recursive: true });
  for (const sub of ["clusters", "drafts", "ready", "rejected", "hold", "reports"]) {
    const from = join(root, sub);
    if (existsSync(from)) {
      renameSync(from, join(archive, sub));
    }
  }
  console.log("[v2-dry-run] archived previous →", archive);
}

async function main() {
  loadEnvFiles();
  // Local dry-runs must use full publisher feed set (VERCEL=1 in env would otherwise shard).
  delete process.env.VERCEL;
  process.env.V2_DRY_RUN = process.env.V2_DRY_RUN || "true";
  process.env.V2_AUTO_PUBLISH = "false";
  process.env.V2_FULL_PUBLISHER_FEEDS = "true";
  delete process.env.V2_ALLOW_DESK_COMPILE;

  if (process.argv.includes("--fresh")) archivePrevious();

  console.log("[v2-dry-run] start", {
    dryRun: process.env.V2_DRY_RUN,
    autoPublish: process.env.V2_AUTO_PUBLISH,
    deskCompile: process.env.V2_ALLOW_DESK_COMPILE || "false",
    store: v2StoreRoot(),
  });

  const stats = await runV2Pipeline({
    maxDiscover: arg("max-discover", 1500),
    maxResearch: arg("max-research", 40),
    skipWrite: process.argv.includes("--skip-write"),
  });

  console.log("[v2-dry-run] stats", stats);
  const ready = listReadyDraftsSync();
  console.log(`[v2-dry-run] READY drafts: ${ready.length}`);
  for (const d of ready) {
    console.log(
      ` - [q=${d.qualityScore} orig=${d.originalityScore} dom=${d.dominantSourceRatio}] ${d.primaryCountry}/${d.category} ${d.title.slice(0, 70)} (${d.wordCount}w)`,
    );
    if (d.readyExplanation) console.log(d.readyExplanation.split("\n").map((l) => `     ${l}`).join("\n"));
  }

  writeFileSync(
    join(v2StoreRoot(), "reports", "dry-run-summary.json"),
    JSON.stringify(
      {
        stats,
        readyCount: ready.length,
        ready: ready.map((d) => ({
          slug: d.proposedSlug,
          title: d.title,
          country: d.primaryCountry,
          category: d.category,
          quality: d.qualityScore,
          originality: d.originalityScore,
          dominantSourceRatio: d.dominantSourceRatio,
          independentSources: d.independentSourceCount,
          facts: d.verifiedFactCount,
          riskFlags: d.riskFlags,
        })),
      },
      null,
      2,
    ),
  );
  console.log("[v2-dry-run] complete — nothing published");
}

main().catch((err) => {
  console.error("[v2-dry-run] fatal", err);
  process.exit(1);
});
