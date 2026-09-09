/**
 * Faithful no-write replay of archived human-gold / recovery packets.
 * Default: frozen snapshots. Pass --live for LIVE_RETRIEVAL_CHECK only.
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
} from "../src/lib/v2/archived-source-evidence";

type Gold = "TRUE_REJECT" | "FALSE_REJECT";

const GOLD: { match: RegExp; gold: Gold; pattern2?: boolean }[] = [
  { match: /Israel targets UK/i, gold: "FALSE_REJECT" },
  { match: /Hurricane Lowell|Floods surge in Hawaii/i, gold: "FALSE_REJECT" },
  { match: /DoorDash/i, gold: "TRUE_REJECT" },
  { match: /UN welcomes/i, gold: "FALSE_REJECT" },
  { match: /US Open 2026|Sabalenka/i, gold: "TRUE_REJECT" },
  { match: /Saudi civil defence|potential danger/i, gold: "FALSE_REJECT" },
  { match: /South Park/i, gold: "FALSE_REJECT" },
  { match: /Deputy Prime Minister|Foreign Affairs meets/i, gold: "TRUE_REJECT" },
  { match: /Smithsonian chief to retire/i, gold: "FALSE_REJECT" },
  { match: /UK, France, Canada/i, gold: "FALSE_REJECT" },
  { match: /OpenAI/i, gold: "FALSE_REJECT" },
  { match: /Burnham says Britain/i, gold: "FALSE_REJECT", pattern2: true },
  { match: /NFL season is opening|Patriots at Seahawks/i, gold: "FALSE_REJECT", pattern2: true },
  { match: /Bell Jar/i, gold: "FALSE_REJECT", pattern2: true },
  { match: /Palestine Action/i, gold: "TRUE_REJECT" },
  { match: /Lawes and Marchant|prove themselves/i, gold: "TRUE_REJECT" },
  { match: /Lonnie Bunch/i, gold: "FALSE_REJECT" },
  { match: /1\.9 Billion|Shuttered Nuclear/i, gold: "FALSE_REJECT" },
  { match: /Hormuz|parliamentary committee/i, gold: "TRUE_REJECT" },
  { match: /Tetris/i, gold: "FALSE_REJECT", pattern2: true },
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

function goldFor(title: string) {
  return GOLD.find((g) => g.match.test(title));
}

function titleEntities(title: string): string[] {
  const named = title.match(/[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}/g) || [];
  const extra = ["NFL", "UK", "US", "UN", "DOE"].filter((e) => title.includes(e));
  return [...new Set([...named, ...extra])].filter((e) => e.length >= 3).slice(0, 12);
}

function factLine(f: {
  role?: string;
  subject?: string;
  predicate?: string;
  object?: string;
  claim: string;
  sourceIds: string[];
  entailment?: string;
}) {
  return {
    role: f.role,
    spo: [f.subject, f.predicate, f.object].filter(Boolean).join(" | "),
    claim: f.claim.slice(0, 220),
    sources: f.sourceIds.length,
    entailment: f.entailment,
  };
}

function malformedOrInverted(f: { subject?: string; predicate?: string; object?: string; claim: string }) {
  const spo = `${f.subject || ""} | ${f.predicate || ""} | ${f.object || ""}`;
  if (/\bwon\b/i.test(f.predicate || "") && /happening|t happening/i.test(spo)) return "inverted_wont";
  if (/Dodge Charger/i.test(f.subject || "") && /won/i.test(f.predicate || "")) return "inverted_prize_winner";
  if (/Palestinians/i.test(f.subject || "") && /announced|banned/i.test(f.predicate || "")) return "inverted_actor";
  if (/Zelensky/i.test(f.subject || "") && /died_or_killed/i.test(f.predicate || "")) return "inverted_killed";
  if (/Navier-?Stokes/i.test(f.subject || "") && /announced/i.test(f.predicate || "")) return "inverted_actor";
  if (/Duane Arnold/i.test(f.subject || "") && /announced|received/i.test(f.predicate || "")) return "inverted_actor";
  if (/South America/i.test(f.subject || "") && /announced/i.test(f.predicate || "")) return "inverted_actor";
  return null;
}

async function extractBlock(url: string, name: string) {
  const html = await fetchSourceHtml(url);
  if (!html) return { url, name, ok: false, reason: "html_empty", paras: [] as string[], passages: [] as ReturnType<typeof extractSourcePassages> };
  const passages = extractSourcePassages(html);
  const allowed = passages.filter((p) => CORE_ALLOWED_PAGE_ZONES.has(p.pageZone));
  const { clean } = stripScrapeChromeParagraphs(allowed.length ? allowed.map((p) => p.text) : passages.map((p) => p.text));
  const paras = clean.slice(0, 16);
  return {
    url,
    name,
    ok: paras.length > 0,
    reason: paras.length ? "ok" : "thin",
    paras,
    passages: allowed.filter((p) => paras.includes(p.text)),
    sampleParas: paras.slice(0, 4).map((p) => p.slice(0, 220)),
  };
}

async function main() {
  loadEnv();
  const live = process.argv.includes("--live");
  const snapshots = loadArchivedSnapshots();
  const out: Record<string, unknown>[] = [];
  let recovered = 0;
  let trueRejectAdmitted = 0;
  let newMulti = 0;
  let falseMulti = 0;
  let inverted = 0;
  let eventMixing = 0;
  let provenance = 0;
  let liveRetrievalFailures = 0;

  for (const packet of snapshots.packets) {
    const gold = goldFor(packet.title) || (packet.gold && packet.gold !== "UNKNOWN" ? { gold: packet.gold, pattern2: false } : undefined);
    console.log("REPLAY", live ? "LIVE_CHECK" : "FROZEN", packet.clusterId, packet.title.slice(0, 64));
    let verified = 0;
    let multiCore: ReturnType<typeof extractFromFrozenPacket>["multiCore"] = [];
    let merged: ReturnType<typeof extractFromFrozenPacket>["facts"] = [];
    const sampleParas: { url: string; ok: boolean; sample?: string[]; retrieval?: string }[] = [];

    if (!live) {
      const extracted = extractFromFrozenPacket(packet);
      verified = extracted.verifiedMulti;
      multiCore = extracted.multiCore;
      merged = extracted.facts;
      for (const source of packet.sources) {
        sampleParas.push({ url: source.url, ok: source.paras.length > 0, sample: source.paras.slice(0, 4).map((p) => p.slice(0, 220)) });
      }
    } else {
      for (const source of packet.sources) {
        const check = await liveRetrievalCheck(source);
        if (check.classification === "RETRIEVAL_FAILURE") {
          liveRetrievalFailures += 1;
          sampleParas.push({ url: source.url, ok: false, retrieval: `RETRIEVAL_FAILURE:${check.outcome}` });
          continue;
        }
        const block = await extractBlock(source.url, source.name);
        sampleParas.push({ url: source.url, ok: block.ok, sample: block.sampleParas, retrieval: check.outcome });
      }
      const blocks = [];
      for (const source of packet.sources) {
        const block = await extractBlock(source.url, source.name);
        blocks.push(block);
      }
      merged = buildAtomicFacts({
        eventTitle: packet.title,
        eventEntities: titleEntities(packet.title),
        cleanBySource: blocks
          .filter((b) => b.ok)
          .map((b) => ({
            url: b.url,
            paras: b.paras,
            passages: b.passages,
            tier: classifySourceTier(b.url, b.name),
            title: b.name,
          })),
      });
      const stats = computeFactSupportStats(merged, new Set(packet.sources.map((s) => s.url)));
      verified = stats.verifiedMultiSupportedCoreFacts;
      multiCore = merged.filter((f) => f.role === "core" && f.sourceIds.length >= 2);
    }

    const bad = multiCore.map((f) => malformedOrInverted(f)).filter(Boolean);
    const smithsonianTold =
      /Smithsonian chief/i.test(packet.title) &&
      multiCore.some((f) => f.predicate === "told" || /putin/i.test(`${f.subject} ${f.object}`));
    const contaminated = merged.some((f) =>
      (f.provenance || []).some((p) => p.passageProvenanceValid === false && f.sourceIds.length >= 2 && f.role === "core"),
    );
    if (verified > 0) newMulti += verified;
    if (gold?.gold === "FALSE_REJECT" && verified > 0 && !smithsonianTold && bad.length === 0) recovered += 1;
    if (gold?.gold === "TRUE_REJECT" && verified > 0) {
      trueRejectAdmitted += 1;
      falseMulti += verified;
    }
    if (bad.length) inverted += bad.length;
    if (smithsonianTold) eventMixing += 1;
    if (contaminated) provenance += 1;

    out.push({
      clusterId: packet.clusterId,
      title: packet.title,
      gold: gold?.gold || packet.gold || "UNKNOWN",
      pattern2: Boolean(gold?.pattern2),
      verifiedMultiSupportedCoreFacts: verified,
      multiCore: multiCore.map(factLine),
      inverted: bad,
      smithsonianTold,
      contaminated,
      sampleParas,
      source: live ? "LIVE_RETRIEVAL_CHECK" : "frozen_snapshot",
    });
  }

  const summary = {
    mode: live ? "LIVE_RETRIEVAL_CHECK" : "FROZEN_SNAPSHOT",
    FALSE_REJECT_recovered: recovered,
    TRUE_REJECT_incorrectly_admitted: trueRejectAdmitted,
    new_multi_CORE: newMulti,
    false_multi_CORE: falseMulti,
    inverted_malformed_CORE: inverted,
    event_mixing: eventMixing,
    provenance_contamination: provenance,
    live_retrieval_failures: liveRetrievalFailures,
  };
  writeFileSync("growth/v2/NO-SHARED-CORE-REPLAY.json", JSON.stringify({ summary, rows: out }, null, 2));
  console.log("SUMMARY", summary);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
