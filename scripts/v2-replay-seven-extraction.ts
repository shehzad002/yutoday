/**
 * Read-only replay of the 7 NARROW_EXTRACTION_PASS diagnostic packets.
 * Default: frozen snapshots. Pass --live to fetch URLs (LIVE_RETRIEVAL_CHECK).
 */
import { existsSync, readFileSync, writeFileSync } from "fs";
import { fetchSourceHtml, extractSourcePassages, CORE_ALLOWED_PAGE_ZONES } from "../src/lib/source-article";
import { stripScrapeChromeParagraphs } from "../src/lib/v2/chrome";
import { buildAtomicFacts, computeFactSupportStats } from "../src/lib/v2/facts";
import { classifySourceTier } from "../src/lib/v2/sources";
import {
  extractFromFrozenPacket,
  liveRetrievalCheck,
  loadArchivedSnapshots,
  snapshotByClusterId,
} from "../src/lib/v2/archived-source-evidence";

const IDS = [
  "c_29993a04fe3a49a6",
  "c_92392964d43ff39b",
  "c_873e8dbe3fb30c5f",
  "c_6a61197638300eb6",
  "c_45530d95a5c57fa0",
  "c_d9a1a7b78559e652",
  "c_0915780eb1e2b59c",
];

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

function titleEntities(title: string): string[] {
  const named = title.match(/[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}/g) || [];
  return [...new Set([...named, ...["UK", "US", "EU"].filter((e) => title.includes(e))])].filter((e) => e.length >= 3).slice(0, 12);
}

async function main() {
  loadEnv();
  const live = process.argv.includes("--live");
  const snapshots = snapshotByClusterId(loadArchivedSnapshots());
  const report = existsSync("growth/v2/archive/WRITE-ELIGIBLE-DIAGNOSTIC-2026-09-08T20-11-16.json")
    ? JSON.parse(readFileSync("growth/v2/archive/WRITE-ELIGIBLE-DIAGNOSTIC-2026-09-08T20-11-16.json", "utf8"))
    : existsSync("growth/v2/WRITE-ELIGIBLE-DIAGNOSTIC.json")
      ? JSON.parse(readFileSync("growth/v2/WRITE-ELIGIBLE-DIAGNOSTIC.json", "utf8"))
      : { rows: [] };
  const out = [];
  for (const id of IDS) {
    const frozen = snapshots.get(id);
    const row = report.rows.find((r: { clusterId: string }) => r.clusterId === id);
    if (!frozen && !row) continue;
    const title = frozen?.title || row.title;
    let verifiedMulti = 0;
    let multi: { spo: string; entailment?: string; sources: number }[] = [];
    let dominantSourceRatio = 0;
    let retrievalNote: string | undefined;

    if (!live && frozen) {
      const extracted = extractFromFrozenPacket(frozen);
      verifiedMulti = extracted.verifiedMulti;
      dominantSourceRatio = extracted.dominantSourceRatio;
      multi = extracted.multiCore.map((f) => ({
        spo: [f.subject, f.predicate, f.object].join(" | "),
        entailment: f.entailment,
        sources: f.sourceIds.length,
      }));
      retrievalNote = "frozen_snapshot";
    } else {
      const researched = (frozen?.sources || row.research.sources) as { url: string; name: string }[];
      const blocks = [];
      const liveFailures: string[] = [];
      for (const s of researched) {
        if (frozen && live) {
          const check = await liveRetrievalCheck(frozen.sources.find((x) => x.url === s.url) || frozen.sources[0]);
          if (check.classification === "RETRIEVAL_FAILURE") {
            liveFailures.push(`${s.url}:${check.outcome}`);
            blocks.push({ url: s.url, name: s.name, ok: false, paras: [] as string[], passages: [] });
            continue;
          }
        }
        const html = await fetchSourceHtml(s.url);
        if (!html) {
          liveFailures.push(`${s.url}:html_empty`);
          blocks.push({ url: s.url, name: s.name, ok: false, paras: [] as string[], passages: [] });
          continue;
        }
        const passages = extractSourcePassages(html);
        const allowed = passages.filter((p) => CORE_ALLOWED_PAGE_ZONES.has(p.pageZone));
        const { clean } = stripScrapeChromeParagraphs(allowed.length ? allowed.map((p) => p.text) : passages.map((p) => p.text));
        blocks.push({
          url: s.url,
          name: s.name,
          ok: clean.length > 0,
          paras: clean.slice(0, 16),
          passages: allowed.filter((p) => clean.includes(p.text)).slice(0, 16),
          tier: classifySourceTier(s.url, s.name),
        });
      }
      if (live && liveFailures.length) retrievalNote = `RETRIEVAL_FAILURE:${liveFailures.join(";")}`;
      const merged = buildAtomicFacts({
        eventTitle: title,
        eventEntities: titleEntities(title),
        cleanBySource: blocks.filter((b) => b.ok).map((b) => ({
          url: b.url,
          paras: b.paras,
          passages: b.passages,
          tier: b.tier || classifySourceTier(b.url, b.name),
          title: b.name,
        })),
      });
      const stats = computeFactSupportStats(merged, new Set(researched.map((s) => s.url)));
      verifiedMulti = stats.verifiedMultiSupportedCoreFacts;
      dominantSourceRatio = stats.dominantSourceRatio;
      multi = merged
        .filter((f) => f.role === "core" && f.sourceIds.length >= 2)
        .map((f) => ({
          spo: [f.subject, f.predicate, f.object].join(" | "),
          entailment: f.entailment,
          sources: f.sourceIds.length,
        }));
    }

    const dominanceHold = dominantSourceRatio >= 1;
    console.log(title.slice(0, 52), "verified=", verifiedMulti, live ? "LIVE" : "FROZEN", retrievalNote || "");
    out.push({
      clusterId: id,
      title,
      beforeTerminal: row?.terminal || "archived",
      verifiedMulti,
      multiCore: multi,
      laterHold: verifiedMulti > 0 ? (dominanceHold ? "HOLD_SOURCE_DOMINANT" : "none_in_this_replay") : "NO_SHARED_CORE",
      dominantSourceRatio,
      source: live ? "LIVE_RETRIEVAL_CHECK" : "frozen_snapshot",
      retrievalNote,
    });
  }
  writeFileSync("growth/v2/NARROW-EXTRACTION-SEVEN-REPLAY.json", JSON.stringify(out, null, 2));
  console.log("wrote growth/v2/NARROW-EXTRACTION-SEVEN-REPLAY.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
