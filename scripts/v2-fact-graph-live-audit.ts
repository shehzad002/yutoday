/**
 * Small live fact-graph audit — STOP BEFORE WRITING.
 * ~10 two-source research packets → human-auditable CORE fact traces.
 *
 * Run: npx tsx scripts/v2-fact-graph-live-audit.ts --limit=10
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { researchCluster } from "../src/lib/v2/research";
import { buildEventObject } from "../src/lib/v2/event";
import { stripProvenanceForWriter } from "../src/lib/v2/fact-integrity";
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

function loadClusters(limit: number): V2Cluster[] {
  const dirs = [
    join(process.cwd(), "growth/v2/dry-run/clusters"),
    join(process.cwd(), "growth/v2/dry-run/hold"),
    join(process.cwd(), "growth/v2/dry-run/ready"),
  ];
  const out: V2Cluster[] = [];
  const seen = new Set<string>();
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (!f.startsWith("c_") || !f.endsWith(".json") || f.startsWith("draft_")) continue;
      const c = JSON.parse(readFileSync(join(dir, f), "utf8")) as V2Cluster;
      if (seen.has(c.clusterId) || (c.sources?.length || 0) < 2) continue;
      seen.add(c.clusterId);
      out.push(c);
      if (out.length >= limit * 4) return out;
    }
  }
  return out;
}

async function main() {
  loadEnvFiles();
  process.env.V2_DRY_RUN = "true";
  process.env.V2_AUTO_PUBLISH = "false";
  const limit = Number(process.argv.find((a) => a.startsWith("--limit="))?.split("=")[1] || 10);
  const candidates = loadClusters(limit);
  const outDir = join(process.cwd(), "growth/v2/fact-graph-live");
  mkdirSync(outDir, { recursive: true });

  const packets: Record<string, unknown>[] = [];
  let researched = 0;
  let graphValid = 0;
  let coreFactsAudited = 0;
  let suspectFalse = 0;

  for (const cluster of candidates) {
    if (researched >= limit) break;
    console.log("\n===", cluster.clusterId, cluster.title.slice(0, 60));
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
    const valid = Boolean(event.factSupport?.factGraphValid || health?.factGraphValid);
    if (valid) graphValid += 1;

    const core = (event.atomicFacts || []).filter((f) => f.role === "core");
    const coreAudit = core.map((f) => {
      coreFactsAudited += 1;
      const prov = f.provenance || [];
      const row = {
        claim: f.claim,
        subject: f.subject,
        predicate: f.predicate,
        object: f.object,
        sources: f.sourceIds.length,
        entailment: f.entailment,
        numericBinding: f.numericBinding,
        integrityConfidence: f.integrityConfidence,
        eventMatchScore: f.eventMatchScore,
        evidence: prov.map((p) => ({
          url: p.sourceUrl,
          text: p.supportingText.slice(0, 220),
        })),
      };
      // Flag missing evidence on multi-core
      if (f.sourceIds.length >= 2 && (!prov.length || f.entailment !== "SUPPORTED")) {
        suspectFalse += 1;
      }
      if (/^jes\b|reported_figure|10-foot/i.test(f.claim)) suspectFalse += 1;
      return row;
    });

    // Prove writer would not see provenance text
    const writerFacts = stripProvenanceForWriter(event.atomicFacts as never);
    const writerLeak = writerFacts.some((f) => JSON.stringify(f).includes("supportingText"));

    const packet = {
      clusterId: cluster.clusterId,
      title: cluster.title,
      factGraphValid: valid,
      action: event.factDominance?.action,
      reason: event.factDominance?.reason,
      multiSupportedCoreFacts: event.factSupport?.multiSupportedCoreFacts,
      eventPurity: event.factSupport?.eventPurity,
      coreAudit,
      writerProvenanceStripped: !writerLeak,
      // STOP BEFORE WRITING — no writeV2Draft call
    };
    packets.push(packet);
    writeFileSync(join(outDir, `${cluster.clusterId}.json`), JSON.stringify(packet, null, 2));
    console.log(
      ` graphValid=${valid} multiCore=${event.factSupport?.multiSupportedCoreFacts} action=${event.factDominance?.action} cores=${core.length}`,
    );
  }

  const precision =
    coreFactsAudited > 0 ? (coreFactsAudited - suspectFalse) / coreFactsAudited : 1;
  const report = {
    generatedAt: new Date().toISOString(),
    mode: "STOP_BEFORE_WRITING",
    researched,
    graphValid,
    coreFactsAudited,
    suspectFalse,
    corePrecision: Number(precision.toFixed(4)),
    target: ">=95% CORE precision; ZERO materially false multi-supported CORE",
    pass: precision >= 0.95 && suspectFalse === 0,
    packets,
  };
  writeFileSync(join(outDir, "AUDIT.json"), JSON.stringify(report, null, 2));
  console.log("\nVERDICT", report.pass ? "LIVE_FACT_GRAPH_PASS" : "LIVE_FACT_GRAPH_FAIL", {
    researched,
    graphValid,
    corePrecision: report.corePrecision,
    suspectFalse,
  });
  if (!report.pass) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
