/**
 * Read-only replay of NO_SHARED_CORE pairs from the latest diagnostic.
 * Does not write articles or change gates.
 */
import { existsSync, readFileSync, writeFileSync } from "fs";
import { fetchSourceHtml, extractSourcePassages, CORE_ALLOWED_PAGE_ZONES } from "../src/lib/source-article";
import { stripScrapeChromeParagraphs } from "../src/lib/v2/chrome";
import { buildAtomicFacts } from "../src/lib/v2/facts";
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

function factLine(f: {
  role?: string;
  subject?: string;
  predicate?: string;
  object?: string;
  claim: string;
  sourceIds: string[];
}) {
  return {
    role: f.role,
    spo: [f.subject, f.predicate, f.object].filter(Boolean).join(" | "),
    claim: f.claim.slice(0, 220),
    sources: f.sourceIds.length,
  };
}

async function extractBlock(url: string, name: string) {
  const html = await fetchSourceHtml(url);
  if (!html) return { url, name, ok: false, reason: "html_empty", paras: [] as string[], facts: [] as ReturnType<typeof factLine>[] };
  const passages = extractSourcePassages(html);
  const allowed = passages.filter((p) => CORE_ALLOWED_PAGE_ZONES.has(p.pageZone)).map((p) => p.text);
  const { clean } = stripScrapeChromeParagraphs(allowed.length ? allowed : passages.map((p) => p.text));
  const paras = clean.slice(0, 12);
  const facts = buildAtomicFacts({
    cleanBySource: [{ url, paras, passages: passages.filter((p) => paras.includes(p.text)), tier: classifySourceTier(url, name), title: name }],
  });
  return {
    url,
    name,
    ok: paras.length > 0,
    reason: paras.length ? "ok" : "thin",
    sampleParas: paras.slice(0, 6).map((p) => p.slice(0, 280)),
    facts: facts.slice(0, 12).map(factLine),
  };
}

async function main() {
  loadEnv();
  const report = JSON.parse(readFileSync("growth/v2/WRITE-ELIGIBLE-DIAGNOSTIC.json", "utf8"));
  const rows = report.rows.filter((row: { terminal: string }) => row.terminal === "NO_SHARED_CORE");
  const out: unknown[] = [];
  for (const row of rows) {
    const sources = row.research.sources.slice(0, 2);
    console.log("AUDITING", row.clusterId, row.title.slice(0, 70));
    const blocks = [];
    for (const source of sources) {
      blocks.push(await extractBlock(source.url, source.name));
    }
    const merged = buildAtomicFacts({
      eventTitle: row.title,
      cleanBySource: blocks
        .filter((b) => b.ok)
        .map((b) => ({
          url: b.url,
          paras: b.sampleParas,
          tier: classifySourceTier(b.url, b.name),
          title: b.name,
        })),
    });
    out.push({
      clusterId: row.clusterId,
      title: row.title,
      sameEventPass: row.research.sameEventPass,
      sameEventReject: row.research.sameEventReject,
      sources: blocks,
      mergedFacts: merged.slice(0, 16).map(factLine),
      multiCore: merged.filter((f) => f.role === "core" && f.sourceIds.length >= 2).map(factLine),
    });
  }
  writeFileSync("growth/v2/NO-SHARED-CORE-AUDIT-RAW.json", JSON.stringify(out, null, 2));
  console.log("wrote growth/v2/NO-SHARED-CORE-AUDIT-RAW.json", out.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
