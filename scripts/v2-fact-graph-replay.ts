/**
 * Replay owner-review failure fixtures through corrected fact graph.
 * Expectation: ZERO known-false CORE facts; HOLD/RESEARCH_MORE is a PASS.
 *
 * Run: npx tsx scripts/v2-fact-graph-replay.ts
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { buildAtomicFacts, assessFactDominance, orderFactsEditorially } from "../src/lib/v2/facts";
import { assessEventPurity } from "../src/lib/v2/fact-integrity";
import type { SourceTier } from "../src/lib/v2/types";

const READY_DIR = join(process.cwd(), "growth/v2/dry-run/ready");
// Also check archive from owner review
const ARCHIVE =
  readdirSync(join(process.cwd(), "growth/v2/dry-run-archive"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => join(process.cwd(), "growth/v2/dry-run-archive", d.name, "ready"))
    .find((p) => existsSync(p)) || READY_DIR;

type TraceRow = {
  id: string;
  title: string;
  action: string;
  reason: string;
  factGraphValid: boolean;
  multiCore: number;
  coreFacts: { claim: string; sources: number; entailment?: string; nums: string[] }[];
  falseCoreSuspect: boolean;
  notes: string[];
};

function loadDrafts(): { id: string; path: string; draft: Record<string, unknown> }[] {
  const dir = existsSync(READY_DIR) && readdirSync(READY_DIR).some((f) => f.startsWith("draft_"))
    ? READY_DIR
    : ARCHIVE;
  return readdirSync(dir)
    .filter((f) => f.startsWith("draft_") && f.endsWith(".json"))
    .map((f) => ({
      id: f.replace(/^draft_/, "").replace(/\.json$/, ""),
      path: join(dir, f),
      draft: JSON.parse(readFileSync(join(dir, f), "utf8")),
    }));
}

/** Heuristics for known-false CORE patterns from owner review. */
function looksLikeFalseCore(claim: string, title: string): string | null {
  const c = claim.toLowerCase();
  const t = title.toLowerCase();
  if (/\bjes\b/.test(c) && c.length < 40) return "clipped_jes";
  if (/\bwon\b/.test(c) && /\bwind/.test(c)) return "winds_won";
  if (/reported_figure/.test(c)) return "fake_reported_figure";
  if (/\b13\b/.test(c) && /afd|saxony/.test(t) && !/43/.test(c)) return "afd_13_vs_43";
  if (/10-foot|won'?t touch/.test(c)) return "quote_fragment";
  if (/brive/.test(c) && /sale/.test(t)) return "sale_brive_mash";
  if (/brazil/.test(c) && /bond|reserve bank/.test(t) && /cop|adelaide/.test(t)) return "rba_cop_mash";
  if (/gaza.*election|election.*gaza/.test(c)) return "gaza_election_spo";
  if (/following the \| announced \| announcement/.test(c)) return "empty_announcement";
  return null;
}

async function main() {
  const outDir = join(process.cwd(), "growth/v2/fact-graph-replay");
  mkdirSync(outDir, { recursive: true });
  const drafts = loadDrafts();
  const rows: TraceRow[] = [];
  let falseCore = 0;
  let heldOk = 0;
  let writeAllowed = 0;

  for (const { id, draft } of drafts) {
    const title = String(draft.title || "");
    const event = draft.event as {
      entities?: string[];
      eventTitle?: string;
      atomicFacts?: unknown[];
    } | undefined;
    const sources = (draft.sources as { url: string; name?: string; tier?: SourceTier }[]) || [];
    // Reconstruct minimal cleanBySource from claims + titles (no live scrape in diagnostic)
    const claims = (draft.claims as { claim: string; sourceUrls?: string[] }[]) || [];
    const byUrl = new Map<string, string[]>();
    for (const s of sources) byUrl.set(s.url, []);
    for (const c of claims) {
      for (const u of c.sourceUrls || []) {
        if (!byUrl.has(u)) byUrl.set(u, []);
        // Only use claim strings that look like source prose, not SPO tuples
        if (c.claim && !c.claim.includes(" | ") && c.claim.length >= 40) {
          byUrl.get(u)!.push(c.claim);
        }
      }
    }

    const cleanBySource = [...byUrl.entries()].map(([url, paras]) => ({
      url,
      tier: (sources.find((s) => s.url === url)?.tier || "B") as SourceTier,
      title: sources.find((s) => s.url === url)?.name || title,
      paras: paras.length ? paras : [title],
    }));

    const entities = event?.entities || [];
    const facts = orderFactsEditorially(
      buildAtomicFacts({
        cleanBySource,
        eventEntities: entities,
        eventTitle: String(event?.eventTitle || title),
        eventId: id,
      }),
    );
    const purity = assessEventPurity({
      cleanBySource,
      eventTitle: String(event?.eventTitle || title),
      eventEntities: entities,
    });
    const dom = assessFactDominance(facts, new Set(), Math.min(2, sources.length), {
      eventTitle: String(event?.eventTitle || title),
      eventEntities: entities,
      cleanBySource,
    });

    const notes: string[] = [];
    if (!purity.pass) notes.push(`purity_fail:${purity.contaminants[0] || purity.purity}`);
    let falseCoreSuspect = false;
    for (const f of facts.filter((x) => x.role === "core")) {
      const hit = looksLikeFalseCore(f.claim, title);
      if (hit && f.sourceIds.length >= 2) {
        falseCoreSuspect = true;
        falseCore += 1;
        notes.push(`FALSE_CORE:${hit}:${f.claim.slice(0, 80)}`);
      }
    }

    if (dom.ok) writeAllowed += 1;
    else heldOk += 1;

    rows.push({
      id,
      title: title.slice(0, 80),
      action: dom.action,
      reason: dom.reason,
      factGraphValid: Boolean(dom.stats.factGraphValid),
      multiCore: dom.stats.multiSupportedCoreFacts || 0,
      coreFacts: facts
        .filter((f) => f.role === "core")
        .map((f) => ({
          claim: f.claim,
          sources: f.sourceIds.length,
          entailment: f.entailment,
          nums: f.numericValues,
        })),
      falseCoreSuspect,
      notes,
    });
  }

  const report = {
    generatedAt: new Date().toISOString(),
    fixtureCount: drafts.length,
    writeAllowed,
    heldOrResearchMore: heldOk,
    falseCoreSuspectCount: falseCore,
    precisionNote: "Diagnostic uses stored claims as passages — not live HTML. Live audit follows.",
    target: "ZERO known false multi-supported CORE facts",
    pass: falseCore === 0,
    rows,
  };

  writeFileSync(join(outDir, "REPLAY.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ pass: report.pass, falseCore, writeAllowed, heldOk, n: drafts.length }, null, 2));
  if (!report.pass) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
