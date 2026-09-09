/**
 * Small live source-retrieval yield test (10–20 same-event candidates).
 * No publish. Measures SE → two-source packet rate.
 *
 *   npx tsx scripts/v2-source-retrieval-live.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { discoverV2Stories } from "../src/lib/v2/discover";
import { clusterDiscoveredItems } from "../src/lib/v2/cluster";
import { clusterResearchPriority, researchCluster } from "../src/lib/v2/research";
import { isSoftLowValueStory } from "../src/lib/v2/source-retrieval";
import { buildEventSpine } from "../src/lib/v2/same-event";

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

async function main() {
  loadEnv();
  process.env.AUTO_PUBLISH = "false";
  process.env.V2_AUTO_PUBLISH = "false";
  process.env.V2_DRY_RUN = "true";

  const target = 16;
  console.log("[live] discovering…");
  const discovery = await discoverV2Stories();
  const { clusters } = clusterDiscoveredItems(discovery.items.slice(0, 500));
  const active = clusters
    .filter((c) => c.status === "CLUSTERED")
    .filter((c) => (c.importance || 0) >= 50)
    .filter((c) => {
      const spine = buildEventSpine({
        title: c.title,
        text: c.sources.map((s) => `${s.title || ""} ${s.description || ""}`).join(" ").slice(0, 1500),
        categoryHint: c.categoryHint,
      });
      return !isSoftLowValueStory(c, spine);
    })
    .sort((a, b) => clusterResearchPriority(b) - clusterResearchPriority(a))
    .slice(0, target);

  console.log(`[live] researching ${active.length} events (from ${clusters.length} clusters)`);

  const rows: Record<string, unknown>[] = [];
  let twoSource = 0;
  let searchAttempts = 0;
  let wrapperFailHints = 0;
  let pubRec = 0;
  let altRec = 0;
  let extractOk = 0;

  for (const c of active) {
    const r = await researchCluster(c);
    searchAttempts += r.sourceSearches || r.searchQueries.length;
    pubRec += r.publisherRecoveries || 0;
    altRec += r.alternateRecoveries || 0;
    if ((r.publisherRecoveries || 0) > 0) wrapperFailHints += 1;
    const urls = r.sourcesUsed.map((s) => s.url).filter((u) => !/news\.google\./i.test(u));
    if (urls.length) extractOk += 1;
    if (r.ok) twoSource += 1;
    rows.push({
      title: c.title.slice(0, 100),
      importance: c.importance,
      ok: r.ok,
      failure: r.failure,
      dropReason: r.dropReason,
      sources: r.sourcesUsed.length,
      publishers: r.sourcesUsed.map((s) => s.name).join(" | "),
      urls: urls.slice(0, 2),
      queries: r.searchQueries.slice(0, 3),
      publisherRecoveries: r.publisherRecoveries || 0,
      alternateRecoveries: r.alternateRecoveries || 0,
      sameEventPass: r.sameEventPass,
      sameEventReject: r.sameEventReject,
    });
    console.log(
      r.ok ? "OK" : "NO",
      c.title.slice(0, 70),
      r.ok ? r.sourcesUsed.map((s) => s.name).join("+") : r.failure || r.dropReason,
    );
  }

  const summary = {
    researched: rows.length,
    twoSourcePackets: twoSource,
    sameEventToTwoSourceRate: rows.length ? twoSource / rows.length : 0,
    searchAttempts,
    eventsWithPublisherRecovery: wrapperFailHints,
    publisherRecoveries: pubRec,
    alternateRecoveries: altRec,
    extractionAtLeastOne: extractOk,
    targetRate: 0.5,
    pass: rows.length >= 10 && twoSource / Math.max(rows.length, 1) >= 0.5,
  };

  const outDir = join(process.cwd(), "growth/v2");
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "SOURCE-RETRIEVAL-LIVE.json"), JSON.stringify({ summary, rows }, null, 2));
  writeFileSync(
    join(outDir, "SOURCE-RETRIEVAL-LIVE.md"),
    [
      "# Source retrieval small live test",
      "",
      `**Events:** ${summary.researched}`,
      `**Two-source packets:** ${summary.twoSourcePackets}/${summary.researched} (${(summary.sameEventToTwoSourceRate * 100).toFixed(0)}%)`,
      `**Publisher recoveries:** ${summary.publisherRecoveries}`,
      `**Alternate recoveries:** ${summary.alternateRecoveries}`,
      `**Target:** SAME-EVENT → TWO-SOURCE >= 50%`,
      "",
      summary.pass
        ? "## PASS — live research yield acceptable"
        : "## FAIL — live research yield below 50%",
      "",
      "| Title | OK | Sources | Failure |",
      "|---|---|---|---|",
      ...rows.map(
        (r) =>
          `| ${(r.title as string).slice(0, 55)} | ${r.ok} | ${r.sources} | ${r.failure || r.dropReason || ""} |`,
      ),
    ].join("\n"),
  );

  console.log("\n[live] summary", summary);
  console.log("[live] wrote growth/v2/SOURCE-RETRIEVAL-LIVE.{json,md}");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
