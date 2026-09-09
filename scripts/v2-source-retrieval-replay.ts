/**
 * Replay the exact 10 source-acquisition diagnostic events through researchCluster.
 * Measures two-source packet yield after SOURCE RETRIEVAL FIX.
 *
 *   npx tsx scripts/v2-source-retrieval-replay.ts
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { researchCluster } from "../src/lib/v2/research";
import { buildSpineSearchQueries, isSoftLowValueStory } from "../src/lib/v2/source-retrieval";
import { buildEventSpine } from "../src/lib/v2/same-event";
import type { V2Cluster } from "../src/lib/v2/types";

function loadEnv() {
  for (const file of [".env.v2.tmp", ".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (!m || process.env[m[1].trim()]) continue;
      process.env[m[1].trim()] = m[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

const DIAG_TITLES = [
  "Hurricane warning issued for western Hawaii as Lowell approaches",
  "Caitlin Clark Posts Unwanted First in Team USA's Narrow Win Over Italy",
  "This Is The Best Domestic Airline For Customer Satisfaction Among Economy Travelers In 2026",
  "Live Champions League table: 2026/27 season standings",
  "Pakistan launch player conduct investigation during dysfunctional England tour",
  "Tokyo Film Festival Adds New Initiatives, Kashiko Kawakita Award to Honor Women in Cinema",
  "Trump’s Trade War Is Shaping the Fight for Congress",
  "Sightings of Meghan at star-studded retreat fuel Cotswolds rumours",
  "Piers Morgan Launches ‘Football Uncensored’ On YouTube After World Cup Series Scored 60M Views",
  "Israel Launches Deadly Strikes in Lebanon as Military Campaign Intensifies",
];

function loadClustersByTitle(titles: string[]): V2Cluster[] {
  const root = join(process.cwd(), "growth/v2/dry-run");
  const byTitle = new Map<string, V2Cluster>();
  for (const dir of ["hold", "clusters"]) {
    const path = join(root, dir);
    if (!existsSync(path)) continue;
    for (const f of readdirSync(path).filter((x) => x.endsWith(".json"))) {
      try {
        const c = JSON.parse(readFileSync(join(path, f), "utf8")) as V2Cluster;
        if (c?.title && !byTitle.has(c.title)) byTitle.set(c.title, c);
      } catch {
        /* skip */
      }
    }
  }
  const out: V2Cluster[] = [];
  for (const t of titles) {
    const exact = byTitle.get(t);
    if (exact) {
      out.push(exact);
      continue;
    }
    // Apostrophe / curly-quote normalization
    const norm = (s: string) => s.replace(/['’`]/g, "'").toLowerCase();
    const hit = [...byTitle.entries()].find(([k]) => norm(k) === norm(t));
    if (hit) out.push(hit[1]);
    else console.warn("[replay] missing cluster for title:", t.slice(0, 70));
  }
  return out;
}

async function main() {
  loadEnv();
  process.env.AUTO_PUBLISH = "false";

  const diagPath = join(process.cwd(), "growth/v2/SOURCE-ACQUISITION-DIAGNOSTIC.json");
  const diag = existsSync(diagPath)
    ? (JSON.parse(readFileSync(diagPath, "utf8")) as {
        title: string;
        classification: string;
        humanObviousSecondSource: string;
      }[])
    : [];

  const clusters = loadClustersByTitle(DIAG_TITLES);
  console.log(`[replay] loaded ${clusters.length}/10 diagnostic clusters`);

  const rows: Record<string, unknown>[] = [];
  let twoSource = 0;
  let softSkipped = 0;
  let pubRec = 0;
  let altRec = 0;
  let extractOk = 0;

  for (const c of clusters) {
    const spine = buildEventSpine({
      title: c.title,
      text: c.sources.map((s) => `${s.title || ""} ${s.description || ""}`).join(" ").slice(0, 2000),
      categoryHint: c.categoryHint,
    });
    const built = buildSpineSearchQueries({ cluster: c, spine, maxQueries: 6 });
    const soft = isSoftLowValueStory(c, spine);
    const prior = diag.find((d) => d.title.replace(/['’]/g, "'") === c.title.replace(/['’]/g, "'"));

    console.log(`\n=== ${c.title.slice(0, 90)}`);
    console.log("  queries:", built.queries);
    console.log("  rejected:", built.rejected.map((r) => r.reason));
    console.log("  soft:", soft, "importance:", c.importance);

    const r = await researchCluster(c);
    const publishers = r.sourcesUsed.map((s) => `${s.tier}:${s.name}`).join(" | ");
    const urls = r.sourcesUsed.map((s) => s.url).filter((u) => !/news\.google\./i.test(u));
    if (r.ok) twoSource += 1;
    if (r.softStorySkipped) softSkipped += 1;
    pubRec += r.publisherRecoveries || 0;
    altRec += r.alternateRecoveries || 0;
    if (urls.length >= 1) extractOk += 1;

    const row = {
      title: c.title,
      priorClass: prior?.classification,
      humanObvious: prior?.humanObviousSecondSource,
      ok: r.ok,
      failure: r.failure,
      dropReason: r.dropReason,
      softStorySkipped: r.softStorySkipped || false,
      sources: r.sourcesUsed.length,
      independentUrls: urls.length,
      publishers,
      urls: urls.slice(0, 3),
      queries: r.searchQueries,
      queriesRejected: r.queriesRejected,
      publisherRecoveries: r.publisherRecoveries,
      alternateRecoveries: r.alternateRecoveries,
      thirdSourceRecoveries: r.thirdSourceRecoveries,
      sameEventPass: r.sameEventPass,
      sameEventReject: r.sameEventReject,
    };
    rows.push(row);
    console.log("  result:", {
      ok: r.ok,
      failure: r.failure,
      drop: r.dropReason,
      soft: r.softStorySkipped,
      sources: r.sourcesUsed.length,
      pubRec: r.publisherRecoveries,
      altRec: r.alternateRecoveries,
      publishers,
    });
  }

  const humanObvious = rows.filter((r) => r.humanObvious === "YES");
  const humanObviousOk = humanObvious.filter((r) => r.ok).length;

  const summary = {
    total: rows.length,
    twoSourcePackets: twoSource,
    twoSourceRate: rows.length ? twoSource / rows.length : 0,
    humanObvious: humanObvious.length,
    humanObviousTwoSource: humanObviousOk,
    humanObviousRate: humanObvious.length ? humanObviousOk / humanObvious.length : 0,
    softSkipped,
    publisherRecoveries: pubRec,
    alternateRecoveries: altRec,
    extractionAtLeastOne: extractOk,
    targetHumanObvious: ">=6/10 if human-obvious existed (diag said 6 YES)",
    passBar: humanObviousOk >= 6 || (twoSource >= 6 && humanObviousOk >= 4),
  };

  const outDir = join(process.cwd(), "growth/v2");
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "SOURCE-RETRIEVAL-REPLAY.json"), JSON.stringify({ summary, rows }, null, 2));

  const md: string[] = [
    "# Source retrieval replay",
    "",
    `**Two-source packets:** ${twoSource}/${rows.length}`,
    `**Human-obvious YES → two-source:** ${humanObviousOk}/${humanObvious.length}`,
    `**Soft skipped:** ${softSkipped}`,
    `**Publisher recoveries:** ${pubRec}`,
    `**Alternate recoveries:** ${altRec}`,
    "",
    "| Title | Prior | Human | OK | Soft | Sources | Recoveries | Failure |",
    "|---|---|---|---|---|---|---|---|",
  ];
  for (const r of rows) {
    md.push(
      `| ${(r.title as string).slice(0, 50)} | ${r.priorClass} | ${r.humanObvious} | ${r.ok} | ${r.softStorySkipped} | ${r.sources} | p${r.publisherRecoveries}/a${r.alternateRecoveries} | ${r.failure || r.dropReason || ""} |`,
    );
  }
  md.push("");
  md.push(
    summary.passBar
      ? "## Verdict candidate: PASS — SOURCE RETRIEVAL FIX VALIDATED (pending small live)"
      : "## Verdict candidate: FAIL — SOURCE RETRIEVAL STILL BLOCKING",
  );
  writeFileSync(join(outDir, "SOURCE-RETRIEVAL-REPLAY.md"), md.join("\n"));

  console.log("\n[replay] summary", summary);
  console.log("[replay] wrote growth/v2/SOURCE-RETRIEVAL-REPLAY.{json,md}");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
