/**
 * Read-only investigation of 12 clearly-good diagnostic packets.
 * Does not change extractor, gates, or artifacts except a JSON dump.
 */
import { existsSync, readFileSync, writeFileSync } from "fs";
import { fetchSourceHtml, extractSourcePassages, CORE_ALLOWED_PAGE_ZONES } from "../src/lib/source-article";
import { stripScrapeChromeParagraphs } from "../src/lib/v2/chrome";
import { buildAtomicFacts, computeFactSupportStats } from "../src/lib/v2/facts";
import { classifySourceTier } from "../src/lib/v2/sources";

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

const IDS = [
  "c_29993a04fe3a49a6",
  "c_92392964d43ff39b",
  "c_873e8dbe3fb30c5f",
  "c_6a61197638300eb6",
  "c_45530d95a5c57fa0",
  "c_84d03baf1f038b0d",
  "c_d9a1a7b78559e652",
  "c_147179d07b953028",
  "c_0915780eb1e2b59c",
  "c_b14bb2d645d8842c",
  "c_13cda1e6998aa073",
];

function titleEntities(title: string): string[] {
  const named = title.match(/[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}/g) || [];
  return [...new Set([...named, ...["UK", "US", "EU", "NFL", "UN"].filter((e) => title.includes(e))])].filter((e) => e.length >= 3).slice(0, 12);
}

async function inspectUrl(url: string, name: string) {
  const html = await fetchSourceHtml(url);
  if (!html) {
    return { url, name, htmlLen: 0, ok: false, reason: "html_empty", allowed: 0, clean: 0, sample: [] as string[], facts: [] as unknown[], passages: [] as unknown[] };
  }
  const passages = extractSourcePassages(html);
  const allowed = passages.filter((p) => CORE_ALLOWED_PAGE_ZONES.has(p.pageZone));
  const { clean } = stripScrapeChromeParagraphs(allowed.length ? allowed.map((p) => p.text) : passages.map((p) => p.text));
  return {
    url,
    name,
    htmlLen: html.length,
    ok: clean.length > 0,
    reason: clean.length ? "ok" : "thin",
    allowed: allowed.length,
    clean: clean.length,
    zones: Object.fromEntries(
      [...new Set(passages.map((p) => p.pageZone))].map((z) => [z, passages.filter((p) => p.pageZone === z).length]),
    ),
    sample: clean.slice(0, 5).map((p) => p.slice(0, 240)),
    paras: clean.slice(0, 16),
    passages: allowed.filter((p) => clean.includes(p.text)).slice(0, 16),
  };
}

function factDump(f: {
  subject?: string;
  predicate?: string;
  object?: string;
  role?: string;
  entailment?: string;
  sourceIds: string[];
  claim: string;
  provenance?: { supportingText?: string; pageZone?: string; passageProvenanceValid?: boolean }[];
}) {
  return {
    spo: [f.subject, f.predicate, f.object].join(" | "),
    role: f.role,
    entailment: f.entailment,
    sources: f.sourceIds.length,
    zone: f.provenance?.[0]?.pageZone,
    provOk: f.provenance?.[0]?.passageProvenanceValid,
    span: (f.provenance?.[0]?.supportingText || "").slice(0, 180),
    claim: f.claim.slice(0, 180),
  };
}

async function main() {
  loadEnv();
  const report = JSON.parse(readFileSync("growth/v2/WRITE-ELIGIBLE-DIAGNOSTIC.json", "utf8"));
  const extraMiliband = report.rows.find((r: { title: string }) => /Miliband/i.test(r.title));
  const ids = extraMiliband && !IDS.includes(extraMiliband.clusterId) ? [...IDS, extraMiliband.clusterId] : IDS;
  const out = [];
  for (const id of ids) {
    const row = report.rows.find((r: { clusterId: string }) => r.clusterId === id);
    if (!row) continue;
    console.log("TRACE", row.clusterId, row.title.slice(0, 70));
    let cluster: { title?: string; sources?: { title?: string; name?: string; url?: string; description?: string }[] } | null = null;
    const cpath = `growth/v2/dry-run/clusters/${id}.json`;
    if (existsSync(cpath)) cluster = JSON.parse(readFileSync(cpath, "utf8"));
    const researched = row.research.sources as { url: string; name: string }[];
    const blocks = [];
    for (const s of researched) {
      const block = await inspectUrl(s.url, s.name);
      const facts = buildAtomicFacts({
        eventTitle: row.title,
        eventEntities: titleEntities(row.title),
        cleanBySource: block.ok
          ? [{ url: s.url, paras: block.paras, passages: block.passages as never[], tier: classifySourceTier(s.url, s.name), title: s.name }]
          : [],
      });
      blocks.push({ ...block, paras: undefined, passages: undefined, facts: facts.map(factDump) });
    }
    const merged = buildAtomicFacts({
      eventTitle: row.title,
      eventEntities: titleEntities(row.title),
      cleanBySource: (
        await Promise.all(
          researched.map(async (s) => {
            const b = await inspectUrl(s.url, s.name);
            return b.ok
              ? { url: s.url, paras: b.paras, passages: b.passages as never[], tier: classifySourceTier(s.url, s.name), title: s.name }
              : null;
          }),
        )
      ).filter(Boolean) as { url: string; paras: string[]; passages: never[]; tier: ReturnType<typeof classifySourceTier>; title: string }[],
    });
    const stats = computeFactSupportStats(merged, new Set(researched.map((s) => s.url)));
    out.push({
      clusterId: row.clusterId,
      title: row.title,
      terminal: row.terminal,
      graph: row.graph,
      research: row.research,
      verifiability: row.verifiability,
      clusterHeadlines: (cluster?.sources || []).map((s) => ({ title: s.title, name: s.name, url: s.url, desc: (s.description || "").slice(0, 180) })),
      perSource: blocks,
      merged: merged.map(factDump),
      verifiedMulti: stats.verifiedMultiSupportedCoreFacts,
      multiFacts: merged.filter((f) => f.sourceIds.length >= 2).map(factDump),
    });
  }
  writeFileSync("growth/v2/WRITE-ELIGIBLE-BOTTLENECK-RAW.json", JSON.stringify(out, null, 2));
  console.log("wrote growth/v2/WRITE-ELIGIBLE-BOTTLENECK-RAW.json", out.length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
