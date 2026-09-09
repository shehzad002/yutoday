/**
 * Bounded, current-state funnel diagnostic. It intentionally stops before the
 * writer and cannot publish. Run with: npx tsx scripts/v2-write-eligible-diagnostic.ts --limit=8
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { clusterDiscoveredItems } from "../src/lib/v2/cluster";
import { discoverV2Stories } from "../src/lib/v2/discover";
import { buildEventObject } from "../src/lib/v2/event";
import { clusterResearchPriority, researchCluster, type ResearchPacket } from "../src/lib/v2/research";
import { gatherSourceCandidates } from "../src/lib/v2/source-candidates";
import { assessVerifiability, type VerifiabilityAssessment } from "../src/lib/v2/verifiability";
import { buildEventSpine } from "../src/lib/v2/same-event";
import { isSoftLowValueStory } from "../src/lib/v2/source-retrieval";

const TERMINALS = [
  "NO_SECOND_SOURCE",
  "SECOND_SOURCE_NOT_SAME_EVENT",
  "SOURCE_NOT_INDEPENDENT",
  "EXTRACTION_FAILED",
  "NO_SHARED_CORE",
  "CORE_ROLE_MISMATCH",
  "CORE_ENTAILMENT_FAILED",
  "FACT_GRAPH_INVALID",
  "INSUFFICIENT_VERIFIED_CORE",
  "SOURCE_DOMINANCE",
  "EVENT_PURITY_FAILED",
  "OTHER",
] as const;
type Terminal = (typeof TERMINALS)[number] | "WRITE_ELIGIBLE";

function loadEnv() {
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
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.split("=")[1];
  return Math.max(1, Math.min(Number(value || fallback), name === "limit" ? 50 : 1000));
}

function classifyResearch(packet: ResearchPacket): Terminal {
  const failures = packet.retrievalFailures || {};
  if (!packet.sourcesUsed.length && Object.values(failures).some((n) => n > 0)) return "EXTRACTION_FAILED";
  if ((packet.sameEventReject || 0) > 0) return "SECOND_SOURCE_NOT_SAME_EVENT";
  if (packet.sourcesUsed.length === 1) return "NO_SECOND_SOURCE";
  if ((packet.sourcesUsed.length || 0) >= 2) return "SOURCE_NOT_INDEPENDENT";
  return "OTHER";
}

function classifyGraph(event: ReturnType<typeof buildEventObject>): Terminal {
  const health = event.factDominance?.factGraphHealth;
  const reason = `${health?.reason || ""} ${(health?.details || []).join(" ")}`.toLowerCase();
  if (health?.factGraphValid && event.factDominance?.action === "WRITE") return "WRITE_ELIGIBLE";
  if (!health?.eventPurityPass || reason.includes("event_purity")) return "EVENT_PURITY_FAILED";
  if (reason.includes("source_dominant")) return "SOURCE_DOMINANCE";
  if (/rolerejected=[1-9]\d*/.test(reason) || reason.includes("direction_invalid")) {
    return "CORE_ROLE_MISMATCH";
  }
  if (reason.includes("entail")) return "CORE_ENTAILMENT_FAILED";
  if ((event.factSupport?.multiSupportedCoreFacts || 0) === 0) return "NO_SHARED_CORE";
  if (event.factDominance?.action === "HOLD_INSUFFICIENT_FACTS") return "INSUFFICIENT_VERIFIED_CORE";
  return "FACT_GRAPH_INVALID";
}

async function main() {
  loadEnv();
  process.env.AUTO_PUBLISH = "false";
  process.env.V2_AUTO_PUBLISH = "false";
  process.env.V2_DRY_RUN = "true";

  const limit = arg("limit", 8);
  const discoveryLimit = arg("discover", 300);
  console.log(`[diagnostic] discovering up to ${discoveryLimit} items; writer and publishing disabled`);
  const discovery = await discoverV2Stories();
  const { clusters } = clusterDiscoveredItems(discovery.items.slice(0, discoveryLimit));
  const eventClusters = clusters;
  const clustered = eventClusters.filter((cluster) => cluster.rejectReason !== "country");
  const assessed = clustered.map((cluster) => {
    const verification = assessVerifiability(cluster);
    const spine = buildEventSpine({
      title: cluster.title,
      text: cluster.sources.map((s) => `${s.title || ""} ${s.description || ""}`).join(" ").slice(0, 1500),
      categoryHint: cluster.categoryHint,
    });
    if (isSoftLowValueStory(cluster, spine) && verification.rankable) {
      return {
        cluster,
        verification: {
          ...verification,
          qualified: false,
          rankable: false,
          hardDisqualifyReason: "listicle_or_junk",
          reasons: ["listicle_or_junk"],
          penalties: [...verification.penalties, "listicle_or_junk"],
        } satisfies VerifiabilityAssessment,
      };
    }
    return { cluster, verification };
  });
  const hardDisqualified = assessed.filter(({ verification }) => !verification.rankable);
  const rankable = assessed
    .filter(({ verification }) => verification.rankable)
    .sort((a, b) => b.verification.score - a.verification.score || clusterResearchPriority(b.cluster) - clusterResearchPriority(a.cluster));
  const selected = rankable.slice(0, Math.min(limit, rankable.length));
  const candidates = selected.map(({ cluster }) => cluster);
  const ranking = selected.map(({ cluster, verification }, index) => ({
    rank: index + 1,
    clusterId: cluster.clusterId,
    title: cluster.title,
    score: verification.score,
    sourceCandidateCount: verification.sourceCandidateCount,
    independentSourceFamilyCount: verification.independentFamilies,
    sameEventConfidence: verification.sameEventConfidence,
    hardOutcome: verification.hardOutcome,
    penalties: verification.penalties,
    reasonSelected: [...verification.reasons, ...verification.penalties].slice(0, 6).join(","),
  }));
  console.log(
    `[diagnostic] clustered=${clustered.length} hardDisqualified=${hardDisqualified.length} rankable=${rankable.length} selected=${candidates.length}`,
  );
  if (ranking.length) {
    const scores = ranking.map((row) => row.score);
    console.log(`[diagnostic] top score range ${Math.min(...scores)}–${Math.max(...scores)}`);
  }

  const counts: Record<Terminal, number> = Object.fromEntries(
    [...TERMINALS, "WRITE_ELIGIBLE"].map((key) => [key, 0]),
  ) as Record<Terminal, number>;
  const rows: Record<string, unknown>[] = [];
  for (const cluster of candidates) {
    const expanded = await gatherSourceCandidates(cluster, 5);
    const research = await researchCluster(expanded);
    let terminal: Terminal;
    let graph: Record<string, unknown> | undefined;
    if (!research.ok) {
      terminal = classifyResearch(research);
    } else {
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
      terminal = classifyGraph(event);
      graph = {
        action: event.factDominance?.action,
        reason: event.factDominance?.reason,
        health: event.factDominance?.factGraphHealth,
        multiSupportedCoreFacts: event.factSupport?.multiSupportedCoreFacts,
        // Every claim that reached CORE on more than one source, with the
        // sentences behind it, so an eligible story can be audited by hand
        // without re-running the slate.
        verifiedCoreClaims: (event.atomicFacts || [])
          .filter((fact) => fact.role === "core" && fact.sourceIds.length >= 2)
          .map((fact) => ({
            claim: `${fact.subject} | ${fact.predicate} | ${fact.object}`,
            sources: fact.sourceIds,
            evidence: (fact.provenance || []).map((p) => p.supportingText),
          })),
      };
    }
    counts[terminal] += 1;
    rows.push({
      clusterId: cluster.clusterId,
      title: cluster.title,
      importance: cluster.importance,
      verifiability: ranking.find((row) => row.clusterId === cluster.clusterId),
      terminal,
      research: {
        ok: research.ok,
        failure: research.failure,
        dropReason: research.dropReason,
        sources: research.sourcesUsed.map((source) => ({ name: source.name, url: source.url, tier: source.tier })),
        sameEventPass: research.sameEventPass,
        sameEventReject: research.sameEventReject,
        retrievalFailures: research.retrievalFailures,
        publisherRecoveries: research.publisherRecoveries,
        alternateRecoveries: research.alternateRecoveries,
      },
      graph,
    });
    console.log(`${terminal.padEnd(28)} ${cluster.title.slice(0, 92)}`);
  }

  const report = {
    generatedAt: new Date().toISOString(),
    mode: "STOP_BEFORE_WRITING",
    safety: { V2_AUTO_PUBLISH: process.env.V2_AUTO_PUBLISH, V2_DRY_RUN: process.env.V2_DRY_RUN },
    discovered: discovery.items.length,
    clustered: clusters.length,
    eventClusters: eventClusters.length,
    countryRejected: eventClusters.filter((cluster) => cluster.rejectReason === "country").length,
    hardDisqualified: hardDisqualified.length + eventClusters.filter((cluster) => cluster.rejectReason === "country").length,
    rankableClusters: rankable.length,
    verifiabilityQualified: rankable.length,
    eligibleCandidates: candidates.length,
    scoreRange: ranking.length
      ? { min: Math.min(...ranking.map((row) => row.score)), max: Math.max(...ranking.map((row) => row.score)) }
      : null,
    ranking,
    terminalCounts: counts,
    rows,
  };
  const outDir = join(process.cwd(), "growth/v2");
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "WRITE-ELIGIBLE-DIAGNOSTIC.json"), JSON.stringify(report, null, 2));
  writeFileSync(
    join(outDir, "WRITE-ELIGIBLE-DIAGNOSTIC.md"),
    [
      "# Write-eligible funnel diagnostic",
      "",
      "**Mode:** stop before writing; auto-publish disabled.",
      `**Candidates:** ${candidates.length}; **discovered:** ${discovery.items.length}; **clusters:** ${clusters.length}; **rankable:** ${rankable.length}; **hard-disqualified:** ${hardDisqualified.length}`,
      "",
      ranking.length
        ? `**Top score range:** ${Math.min(...ranking.map((row) => row.score))}–${Math.max(...ranking.map((row) => row.score))}`
        : "",
      "",
      "| Rank | Score | Families | Sources | Hard outcome | Title |",
      "|---:|---:|---:|---:|---|---|",
      ...ranking.map((row) => `| ${row.rank} | ${row.score} | ${row.independentSourceFamilyCount} | ${row.sourceCandidateCount} | ${row.hardOutcome} | ${row.title.replace(/\|/g, " ").slice(0, 70)} |`),
      "",
      "| Terminal reason | Count |",
      "|---|---:|",
      ...[...TERMINALS, "WRITE_ELIGIBLE"].map((key) => `| ${key} | ${counts[key]} |`),
      "",
      "| Title | Terminal | Sources | Retrieval failures |",
      "|---|---|---:|---|",
      ...rows.map((row) => {
        const research = row.research as { sources: unknown[]; retrievalFailures?: Record<string, number> };
        return `| ${String(row.title).replace(/\|/g, " ").slice(0, 70)} | ${row.terminal} | ${research.sources.length} | ${Object.entries(research.retrievalFailures || {}).map(([k, v]) => `${k}:${v}`).join(", ")} |`;
      }),
    ].join("\n"),
  );
  console.log("[diagnostic] wrote growth/v2/WRITE-ELIGIBLE-DIAGNOSTIC.{json,md}");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
