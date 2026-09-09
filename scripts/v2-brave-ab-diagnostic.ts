/**
 * A/B source-acquisition diagnostic. Same discovery slate.
 * A = existing research. B = existing + Brave fallback.
 * Writer and publish stay off. Extractor unchanged.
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
import { emptyBraveStats } from "../src/lib/v2/brave-search";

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
  "WRITE_ELIGIBLE",
] as const;
type Terminal = (typeof TERMINALS)[number];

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
  if (/rolerejected=[1-9]\d*/.test(reason) || reason.includes("direction_invalid")) return "CORE_ROLE_MISMATCH";
  if (reason.includes("entail")) return "CORE_ENTAILMENT_FAILED";
  if ((event.factSupport?.multiSupportedCoreFacts || 0) === 0) return "NO_SHARED_CORE";
  if (event.factDominance?.action === "HOLD_INSUFFICIENT_FACTS") return "INSUFFICIENT_VERIFIED_CORE";
  return "FACT_GRAPH_INVALID";
}

function emptyCounts(): Record<Terminal, number> {
  return Object.fromEntries(TERMINALS.map((k) => [k, 0])) as Record<Terminal, number>;
}

function evaluate(clusterTitle: string, clusterId: string, country: string, countryConfidence: string, countryReason: string, topic: string, research: ResearchPacket) {
  let terminal: Terminal;
  let graph: Record<string, unknown> | undefined;
  if (!research.ok) {
    terminal = classifyResearch(research);
  } else {
    const event = buildEventObject({
      clusterId,
      title: clusterTitle,
      country,
      countryConfidence: countryConfidence as "high" | "medium" | "low",
      countryReason,
      topic,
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
    };
  }
  return { terminal, graph };
}

function summarize(rows: { terminal: string; research: ResearchPacket; graph?: Record<string, unknown> }[]) {
  const counts = emptyCounts();
  for (const row of rows) counts[row.terminal as Terminal] += 1;
  const researchOk = rows.filter((r) => r.research.ok).length;
  const src2 = rows.filter((r) => (r.research.sourcesUsed || []).length >= 2).length;
  const verified = rows.filter((r) => Number(r.graph?.multiSupportedCoreFacts || 0) > 0).length;
  const factGraphValid = rows.filter((r) => {
    const health = r.graph?.health as { factGraphValid?: boolean } | undefined;
    return Boolean(health?.factGraphValid);
  }).length;
  return {
    selected: rows.length,
    researchOk,
    independentSourcesGe2: src2,
    verifiedMultiCore: verified,
    FACT_GRAPH_VALID: factGraphValid,
    WRITE_ELIGIBLE: counts.WRITE_ELIGIBLE,
    terminals: counts,
  };
}

function eventKey(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(the|latest|here s|heres|where|after|with)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);
}

async function main() {
  loadEnv();
  process.env.AUTO_PUBLISH = "false";
  process.env.V2_AUTO_PUBLISH = "false";
  process.env.V2_DRY_RUN = "true";

  const limit = arg("limit", 50);
  const discoveryLimit = arg("discover", 1000);
  const hasKey = Boolean(process.env.BRAVE_SEARCH_API_KEY);
  console.log(`[brave-ab] discovering up to ${discoveryLimit}; writer off; brave key=${hasKey ? "present" : "MISSING"}`);

  const discovery = await discoverV2Stories();
  const { clusters } = clusterDiscoveredItems(discovery.items.slice(0, discoveryLimit));
  const clustered = clusters.filter((cluster) => cluster.rejectReason !== "country");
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
  const rankable = assessed
    .filter(({ verification }) => verification.rankable)
    .sort((a, b) => b.verification.score - a.verification.score || clusterResearchPriority(b.cluster) - clusterResearchPriority(a.cluster));
  const selected = rankable.slice(0, Math.min(limit, rankable.length));

  const rowsA: Record<string, unknown>[] = [];
  const rowsB: Record<string, unknown>[] = [];
  let braveRequests = 0;
  let braveEvents = 0;
  let newIndependentUrls = 0;
  let rejectedSyndication = 0;
  let rejectedWrongEvent = 0;
  let incrementalTwoSource = 0;
  let incrementalVerifiedCore = 0;

  for (const { cluster } of selected) {
    const expanded = await gatherSourceCandidates(cluster, 5);
    const researchA = await researchCluster(expanded, { brave: false });
    const evalA = evaluate(
      cluster.title,
      cluster.clusterId,
      String(cluster.primaryCountry),
      cluster.countryConfidence || "medium",
      cluster.countryReason || "cluster",
      cluster.categoryHint,
      researchA,
    );
    const rowA = {
      clusterId: cluster.clusterId,
      title: cluster.title,
      terminal: evalA.terminal,
      research: researchA,
      graph: evalA.graph,
    };
    rowsA.push(rowA);
    console.log(`A ${evalA.terminal.padEnd(28)} ${cluster.title.slice(0, 80)}`);

    let researchB = researchA;
    let evalB = evalA;
    let reused = true;
    const needB =
      hasKey &&
      (evalA.terminal === "NO_SECOND_SOURCE" ||
        evalA.terminal === "SECOND_SOURCE_NOT_SAME_EVENT" ||
        evalA.terminal === "NO_SHARED_CORE" ||
        evalA.terminal === "EXTRACTION_FAILED" ||
        (researchA.sourcesUsed || []).length < 2);
    if (needB) {
      reused = false;
      researchB = await researchCluster(expanded, { brave: true });
      evalB = evaluate(
        cluster.title,
        cluster.clusterId,
        String(cluster.primaryCountry),
        cluster.countryConfidence || "medium",
        cluster.countryReason || "cluster",
        cluster.categoryHint,
        researchB,
      );
    }
    const brave = researchB.brave || emptyBraveStats(hasKey);
    if (brave.invoked) {
      braveEvents += 1;
      braveRequests += brave.apiRequests;
      newIndependentUrls += brave.newIndependentUrls;
      rejectedSyndication += brave.rejectedSyndication;
      rejectedWrongEvent += brave.rejectedWrongEvent;
    }
    if (!reused && (researchA.sourcesUsed || []).length < 2 && (researchB.sourcesUsed || []).length >= 2) {
      incrementalTwoSource += 1;
    }
    const multiA = Number(evalA.graph?.multiSupportedCoreFacts || 0);
    const multiB = Number(evalB.graph?.multiSupportedCoreFacts || 0);
    if (!reused && multiA === 0 && multiB > 0) incrementalVerifiedCore += 1;

    rowsB.push({
      clusterId: cluster.clusterId,
      title: cluster.title,
      terminal: evalB.terminal,
      research: {
        ok: researchB.ok,
        sources: researchB.sourcesUsed.map((s) => ({ name: s.name, url: s.url, tier: s.tier })),
        sameEventPass: researchB.sameEventPass,
        sameEventReject: researchB.sameEventReject,
        retrievalFailures: researchB.retrievalFailures,
        brave,
      },
      graph: evalB.graph,
      reusedA: reused,
    });
    console.log(`B ${evalB.terminal.padEnd(28)} ${reused ? "reuse-A" : "brave"} ${cluster.title.slice(0, 72)}`);
  }

  const compactA = rowsA.map((r) => ({
    terminal: r.terminal as string,
    research: r.research as ResearchPacket,
    graph: r.graph as Record<string, unknown> | undefined,
  }));
  const summaryA = summarize(compactA);
  const summaryB = {
    selected: rowsB.length,
    researchOk: rowsB.filter((r) => Boolean((r.research as { ok?: boolean }).ok) || (r.reusedA && (rowsA.find((a) => a.clusterId === r.clusterId)?.research as ResearchPacket)?.ok)).length,
    independentSourcesGe2: rowsB.filter((r) => {
      const sources = (r.research as { sources?: { url: string }[] }).sources;
      if (sources) return sources.length >= 2;
      return ((r.research as ResearchPacket).sourcesUsed || []).length >= 2;
    }).length,
    verifiedMultiCore: rowsB.filter((r) => Number((r.graph as { multiSupportedCoreFacts?: number } | undefined)?.multiSupportedCoreFacts || 0) > 0).length,
    FACT_GRAPH_VALID: rowsB.filter((r) => Boolean((r.graph as { health?: { factGraphValid?: boolean } } | undefined)?.health?.factGraphValid)).length,
    WRITE_ELIGIBLE: rowsB.filter((r) => r.terminal === "WRITE_ELIGIBLE").length,
    terminals: emptyCounts(),
  };
  for (const row of rowsB) summaryB.terminals[row.terminal as Terminal] += 1;

  const writeB = rowsB.filter((r) => r.terminal === "WRITE_ELIGIBLE");
  const uniqueKeys = new Set(writeB.map((r) => eventKey(String(r.title))));
  const report = {
    generatedAt: new Date().toISOString(),
    mode: "STOP_BEFORE_WRITING",
    braveKeyPresent: hasKey,
    discovered: discovery.items.length,
    clustered: clusters.length,
    rankable: rankable.length,
    A: summaryA,
    B: summaryB,
    uniqueHumanSafeWriteEligibleB: uniqueKeys.size,
    brave: {
      apiRequests: braveRequests,
      eventsInvoked: braveEvents,
      newIndependentCandidateUrls: newIndependentUrls,
      rejectedSyndication,
      rejectedWrongEvent,
      incrementalTwoSourceSuccesses: incrementalTwoSource,
      incrementalVerifiedCore: incrementalVerifiedCore,
    },
    writeEligibleB: writeB.map((r) => ({ title: r.title, clusterId: r.clusterId })),
  };
  mkdirSync(join(process.cwd(), "growth/v2"), { recursive: true });
  writeFileSync(join(process.cwd(), "growth/v2/BRAVE-AB-DIAGNOSTIC.json"), JSON.stringify(report, null, 2));
  writeFileSync(
    join(process.cwd(), "growth/v2/BRAVE-AB-DIAGNOSTIC.md"),
    [
      "# Brave source-acquisition A/B",
      "",
      `**Mode:** stop before writing. Brave production flag remains OFF. Key present: ${hasKey}.`,
      "",
      "| Metric | A | B | Δ |",
      "|---|---:|---:|---:|",
      ...["selected", "researchOk", "independentSourcesGe2", "verifiedMultiCore", "FACT_GRAPH_VALID", "WRITE_ELIGIBLE"].map((k) => {
        const a = Number((summaryA as Record<string, number>)[k]);
        const b = Number((summaryB as Record<string, number>)[k]);
        return `| ${k} | ${a} | ${b} | ${b - a} |`;
      }),
      "",
      `Unique human-safe WRITE_ELIGIBLE (B): ${uniqueKeys.size}`,
      "",
      `Brave API requests: ${braveRequests}`,
      `Events invoked: ${braveEvents}`,
      `New independent candidate URLs: ${newIndependentUrls}`,
      `Rejected syndication: ${rejectedSyndication}`,
      `Rejected wrong event: ${rejectedWrongEvent}`,
      `Incremental two-source successes: ${incrementalTwoSource}`,
      `Incremental verified CORE: ${incrementalVerifiedCore}`,
    ].join("\n"),
  );
  console.log("[brave-ab] wrote growth/v2/BRAVE-AB-DIAGNOSTIC.{json,md}");
  console.log(JSON.stringify(report.A, null, 2));
  console.log(JSON.stringify(report.B, null, 2));
  console.log(JSON.stringify(report.brave, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
