/**
 * Fresh ~10 two-source packets — STOP BEFORE WRITING.
 * Human-auditable CORE recovery after recall fixes.
 *
 * Run: npx tsx scripts/v2-fact-recall-fresh.ts --limit=10
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { researchCluster } from "../src/lib/v2/research";
import { buildEventObject } from "../src/lib/v2/event";
import type { V2Cluster } from "../src/lib/v2/types";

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

const PRIOR_19 = new Set(
  JSON.parse(readFileSync(join(process.cwd(), "growth/v2/fact-recall-19-ids.json"), "utf8")) as string[],
);

function loadFreshClusters(limit: number): V2Cluster[] {
  const dirs = [
    join(process.cwd(), "growth/v2/dry-run/clusters"),
    join(process.cwd(), "growth/v2/dry-run/hold"),
  ];
  const out: V2Cluster[] = [];
  const seen = new Set<string>();
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (!f.startsWith("c_") || !f.endsWith(".json")) continue;
      const c = JSON.parse(readFileSync(join(dir, f), "utf8")) as V2Cluster & {
        rejectReason?: string;
        dropReason?: string;
      };
      if (seen.has(c.clusterId) || PRIOR_19.has(c.clusterId)) continue;
      if ((c.sources?.length || 0) < 2) continue;
      // Prefer clusters that previously reached research_more or researching
      if (c.rejectReason && !["research_more", "research_failed", "conflicting_facts"].includes(c.rejectReason)) {
        continue;
      }
      seen.add(c.clusterId);
      out.push(c);
      if (out.length >= limit * 5) return out;
    }
  }
  return out;
}

async function main() {
  loadEnvFiles();
  process.env.V2_DRY_RUN = "true";
  process.env.V2_AUTO_PUBLISH = "false";
  const limit = Number(process.argv.find((a) => a.startsWith("--limit="))?.split("=")[1] || 10);
  const candidates = loadFreshClusters(limit);
  const outDir = join(process.cwd(), "growth/v2/fact-recall-fresh");
  mkdirSync(outDir, { recursive: true });

  const packets: Record<string, unknown>[] = [];
  let researched = 0;
  let graphValid = 0;
  let multiCoreTotal = 0;
  let suspectFalse = 0;

  for (const cluster of candidates) {
    if (researched >= limit) break;
    console.log("\n===", cluster.clusterId, cluster.title.slice(0, 70));
    const research = await researchCluster(cluster);
    if (!research.ok || research.cleanBySource.length < 2) {
      console.log(" research_fail", research.failure || research.dropReason);
      continue;
    }
    researched += 1;

    const event = buildEventObject({
      clusterId: cluster.clusterId,
      title: cluster.title,
      country: String(cluster.primaryCountry),
      countryConfidence: cluster.countryConfidence || "medium",
      countryReason: cluster.countryReason || "cluster",
      topic: cluster.categoryHint,
      sourcesUsed: research.sourcesUsed,
      cleanSnippetsBySource: research.cleanBySource,
      claims: research.claims,
    });

    const health = event.factDominance?.factGraphHealth;
    const valid = Boolean(health?.factGraphValid || event.factSupport?.factGraphValid);
    if (valid) graphValid += 1;

    const multiCore = (event.atomicFacts || []).filter(
      (f) =>
        f.role === "core" &&
        f.sourceIds.length >= 2 &&
        f.entailment === "SUPPORTED" &&
        !f.entityAmbiguous &&
        (f.integrityConfidence ?? 0) >= 0.7 &&
        !(f.conflicts?.length),
    );
    multiCoreTotal += multiCore.length;

    const audited = multiCore.map((f) => {
      const r = f.semanticRoles;
      const row = {
        claim: f.claim,
        subject: f.subject,
        predicate: f.predicate,
        object: f.object,
        roles: r
          ? {
              actor: r.actor,
              action: r.action,
              patient: r.patient,
              polarity: r.polarity,
              modality: r.modality,
              evidenceType: r.evidenceType,
              dateType: r.dateType,
              time: r.time,
              location: r.location,
              attribution: r.attributionSpeaker,
              directionValid: r.argumentDirectionValid,
              entailment: r.roleEntailment,
            }
          : null,
        evidence: (f.provenance || []).map((p) => ({
          url: p.sourceUrl,
          text: p.supportingText.slice(0, 220),
        })),
      };
      if (/brilliant and brave|reported_figure|^Speaking\b|^Jes\b|gains\b/i.test(f.claim)) suspectFalse += 1;
      if (/^(brilliant|brave|amazing|Outstanding Animated|Speaking|Guardian)/i.test(f.subject)) suspectFalse += 1;
      if (r && (!r.argumentDirectionValid || r.roleEntailment !== "SUPPORTED")) suspectFalse += 1;
      return row;
    });

    const packet = {
      clusterId: cluster.clusterId,
      title: cluster.title,
      sources: research.sourcesUsed.map((s) => s.url),
      factGraphValid: valid,
      rejectionReason: health?.reason || event.factDominance?.reason,
      multiCore: audited,
      passages: research.cleanBySource.slice(0, 2).map((b) => ({
        url: b.url,
        sample: b.paras.slice(0, 3).map((p) => p.slice(0, 280)),
      })),
    };
    packets.push(packet);
    writeFileSync(join(outDir, `${cluster.clusterId}.json`), JSON.stringify(packet, null, 2));
    console.log(
      valid ? "VALID" : "BLOCK",
      `multiCore=${multiCore.length}`,
      health?.reason || event.factDominance?.reason,
    );
  }

  const summary = {
    researched,
    factGraphValid: graphValid,
    multiCoreFacts: multiCoreTotal,
    suspectFalseHeuristic: suspectFalse,
    precisionProxy: multiCoreTotal ? (multiCoreTotal - suspectFalse) / multiCoreTotal : 1,
    packets: packets.map((p) => ({
      id: (p as { clusterId: string }).clusterId,
      title: (p as { title: string }).title,
      valid: (p as { factGraphValid: boolean }).factGraphValid,
      multiCore: ((p as { multiCore: unknown[] }).multiCore || []).length,
      reason: (p as { rejectionReason?: string }).rejectionReason,
    })),
  };
  writeFileSync(join(outDir, "SUMMARY.json"), JSON.stringify(summary, null, 2));
  console.log("\n=== FRESH SUMMARY ===");
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
