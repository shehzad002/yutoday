/**
 * Shared-CORE recall diagnosis.
 *
 * Takes the NO_SHARED_CORE packets from a persisted top-50 diagnostic, freezes
 * their article evidence once, then explains for every cross-source fact pair
 * exactly where equivalence / max-common projection failed.
 *
 * Pass 1 (network):  npx tsx scripts/v2-shared-core-diagnose.ts --freeze
 * Pass 2 (offline):  npx tsx scripts/v2-shared-core-diagnose.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fetchSourceHtml, extractSourcePassages, type SourcePassage } from "../src/lib/source-article";
import { isCleanExtraction, stripScrapeChromeParagraphs } from "../src/lib/v2/chrome";
import { classifySourceTier } from "../src/lib/v2/sources";
import { sourceFamily } from "../src/lib/v2/syndication";
import { buildAtomicFacts, type AtomicFact } from "../src/lib/v2/facts";
import {
  explainEquivalenceFailure,
  type EnrichedAtomicFact,
  type EquivalenceStage,
} from "../src/lib/v2/fact-integrity";

const SNAPSHOT = join(process.cwd(), "growth/v2/snapshots/shared-core-diagnosis.json");
const REPORT = join(process.cwd(), "growth/v2/SHARED-CORE-DIAGNOSIS.json");

type FrozenSource = {
  url: string;
  name: string;
  family: string;
  paras: string[];
  passages: SourcePassage[];
};

type FrozenPacket = {
  clusterId: string;
  title: string;
  entities: string[];
  sources: FrozenSource[];
};

type PacketClass =
  | "TRUE_NO_SHARED_FACT"
  | "PASSAGE_RECALL_FAILURE"
  | "CLAIM_EXTRACTION_FAILURE"
  | "ENTITY_NORMALIZATION_FAILURE"
  | "PREDICATE_EQUIVALENCE_FAILURE"
  | "ROLE_NORMALIZATION_FAILURE"
  | "MODALITY_ATTRIBUTION_FAILURE"
  | "MAX_COMMON_CLAIM_FAILURE"
  | "UPDATE_STAGE_MISMATCH"
  | "OTHER";

function titleEntities(title: string): string[] {
  return (title.match(/\b[A-Z][A-Za-z0-9&.'’-]*(?:\s+[A-Z][A-Za-z0-9&.'’-]*){0,3}\b/g) || []).slice(0, 8);
}

function contentTokens(text: string): Set<string> {
  const stop = new Set(
    `the a an and or but of to in on at for from with by as that this it its they them their said says say
     was were is are be been has have had will would could should may might not no more most after before
     about over under into than then when where which who whom whose what while also his her he she we you`.split(
      /\s+/,
    ),
  );
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 3 && !stop.has(t)),
  );
}

function overlap(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const t of a) if (b.has(t)) n += 1;
  return n / (a.size + b.size - n || 1);
}

async function freeze() {
  const diag = JSON.parse(
    readFileSync(join(process.cwd(), "growth/v2/WRITE-ELIGIBLE-DIAGNOSTIC.json"), "utf8"),
  ) as {
    rows: {
      clusterId: string;
      title: string;
      terminal: string;
      research?: { sources?: { name: string; url: string }[] };
    }[];
  };

  const rows = diag.rows.filter(
    (r) => r.terminal === "NO_SHARED_CORE" && (r.research?.sources?.length || 0) >= 2,
  );
  console.log(`freezing ${rows.length} NO_SHARED_CORE packets`);

  const packets: FrozenPacket[] = [];
  for (const row of rows) {
    const sources: FrozenSource[] = [];
    for (const src of row.research!.sources!.slice(0, 3)) {
      const html = await fetchSourceHtml(src.url);
      if (!html) {
        console.log("  html_empty", src.url);
        continue;
      }
      const raw = extractSourcePassages(html).slice(0, 20);
      const { clean } = stripScrapeChromeParagraphs(raw.map((p) => p.text));
      const check = isCleanExtraction(clean);
      if (!check.ok) {
        console.log("  chrome_or_thin", src.url);
        continue;
      }
      const used = new Set<number>();
      const passages = check.clean.flatMap((text) => {
        const normalized = text.replace(/\s+/g, " ").trim();
        const index = raw.findIndex(
          (p, i) => !used.has(i) && p.text.replace(/\s+/g, " ").trim() === normalized,
        );
        if (index < 0) return [];
        used.add(index);
        return [{ ...raw[index], text }];
      });
      sources.push({
        url: src.url,
        name: src.name,
        family: sourceFamily(src.url, src.name),
        paras: check.clean,
        passages,
      });
    }
    if (sources.length < 2) {
      console.log("  SKIP (<2 usable)", row.title.slice(0, 60));
      continue;
    }
    packets.push({
      clusterId: row.clusterId,
      title: row.title,
      entities: titleEntities(row.title),
      sources,
    });
    console.log("  ok", row.title.slice(0, 60), sources.map((s) => s.family).join(","));
  }

  mkdirSync(dirname(SNAPSHOT), { recursive: true });
  writeFileSync(
    SNAPSHOT,
    JSON.stringify({ generatedAt: new Date().toISOString(), packets }, null, 2),
  );
  console.log("wrote", SNAPSHOT, "packets", packets.length);
}

function factView(f: AtomicFact) {
  const roles = f.semanticRoles as unknown as Record<string, unknown> | undefined;
  return {
    role: f.role,
    subject: f.subject,
    predicate: f.predicate,
    object: f.object,
    date: f.date,
    location: f.location,
    nums: f.numericValues,
    entailment: f.entailment,
    entityCanonical: f.entityCanonical,
    entityAmbiguous: f.entityAmbiguous,
    integrity: f.integrityConfidence,
    argumentDirectionValid: f.argumentDirectionValid,
    semanticRoles: roles
      ? {
          actor: roles.actor,
          action: roles.action,
          patient: roles.patient,
          target: roles.target,
          recipient: roles.recipient,
          modality: roles.modality,
          attribution: roles.attribution,
          temporal: roles.temporal ?? roles.time,
          roleEntailment: roles.roleEntailment,
          argumentDirectionValid: roles.argumentDirectionValid,
        }
      : null,
    passage: (f.provenance || [])[0]?.supportingText?.slice(0, 240),
  };
}

const STAGE_TO_CLASS: Record<EquivalenceStage, PacketClass> = {
  equivalent: "OTHER",
  projected: "OTHER",
  predicate: "PREDICATE_EQUIVALENCE_FAILURE",
  entity_ambiguous: "ENTITY_NORMALIZATION_FAILURE",
  subject_entity: "ENTITY_NORMALIZATION_FAILURE",
  numeric: "MAX_COMMON_CLAIM_FAILURE",
  object: "MAX_COMMON_CLAIM_FAILURE",
  location: "MAX_COMMON_CLAIM_FAILURE",
  role_direction: "ROLE_NORMALIZATION_FAILURE",
  modality_attribution: "MODALITY_ATTRIBUTION_FAILURE",
  other: "OTHER",
};

function analyse() {
  const snap = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as {
    packets: FrozenPacket[];
  };

  const classCounts: Record<string, number> = {};
  const stageCounts: Record<string, number> = {};
  const rows: Record<string, unknown>[] = [];

  for (const packet of snap.packets) {
    const [a, b] = packet.sources;
    const blockOf = (s: FrozenSource) => ({
      url: s.url,
      paras: s.paras,
      passages: s.passages,
      tier: classifySourceTier(s.url, s.name),
      title: s.name,
    });

    const factsA = buildAtomicFacts({
      cleanBySource: [blockOf(a)],
      eventTitle: packet.title,
      eventEntities: packet.entities,
      eventId: packet.clusterId,
    });
    const factsB = buildAtomicFacts({
      cleanBySource: [blockOf(b)],
      eventTitle: packet.title,
      eventEntities: packet.entities,
      eventId: packet.clusterId,
    });
    const merged = buildAtomicFacts({
      cleanBySource: packet.sources.map(blockOf),
      eventTitle: packet.title,
      eventEntities: packet.entities,
      eventId: packet.clusterId,
    });
    const multiCore = merged.filter((f) => f.role === "core" && f.sourceIds.length >= 2);

    const substantive = (fs: AtomicFact[]) =>
      fs.filter((f) => f.role === "core" || f.role === "detail" || f.role === "status");

    const pairs: {
      stage: EquivalenceStage;
      detail: Record<string, unknown>;
    }[] = [];
    for (const fa of substantive(factsA)) {
      for (const fb of substantive(factsB)) {
        pairs.push(
          explainEquivalenceFailure(
            fa as EnrichedAtomicFact,
            fb as EnrichedAtomicFact,
            packet.entities,
          ),
        );
      }
    }

    // Passage-level recall probe: do the two articles contain a strongly
    // overlapping sentence pair that never became a fact pair?
    const factSentencesA = new Set(
      factsA.flatMap((f) => (f.provenance || []).map((p) => p.supportingText)),
    );
    const factSentencesB = new Set(
      factsB.flatMap((f) => (f.provenance || []).map((p) => p.supportingText)),
    );
    const sentsOf = (s: FrozenSource) =>
      s.paras
        .flatMap((p) => p.split(/(?<=[.!?])\s+/))
        .map((x) => x.trim())
        .filter((x) => x.length >= 40 && x.length <= 400);
    let bestUnextracted: { a: string; b: string; jac: number } | null = null;
    for (const sa of sentsOf(a)) {
      const ta = contentTokens(sa);
      for (const sb of sentsOf(b)) {
        const jac = overlap(ta, contentTokens(sb));
        if (jac > (bestUnextracted?.jac ?? 0.22)) {
          const covered = factSentencesA.has(sa) && factSentencesB.has(sb);
          if (!covered) bestUnextracted = { a: sa.slice(0, 220), b: sb.slice(0, 220), jac };
        }
      }
    }

    const stageOrder: EquivalenceStage[] = [
      "equivalent",
      "projected",
      "object",
      "numeric",
      "location",
      "subject_entity",
      "entity_ambiguous",
      "predicate",
      "modality_attribution",
      "role_direction",
      "other",
    ];
    const seen = new Set(pairs.map((p) => p.stage));
    const nearest = stageOrder.find((s) => seen.has(s)) || "other";
    const closest = pairs.find((p) => p.stage === nearest);

    const stageHistogram: Record<string, number> = {};
    for (const p of pairs) stageHistogram[p.stage] = (stageHistogram[p.stage] || 0) + 1;

    let klass: PacketClass;
    if (multiCore.length) klass = "OTHER";
    else if (!substantive(factsA).length || !substantive(factsB).length) {
      klass = "CLAIM_EXTRACTION_FAILURE";
    } else if (bestUnextracted && bestUnextracted.jac >= 0.34) {
      klass = "PASSAGE_RECALL_FAILURE";
    } else {
      klass = STAGE_TO_CLASS[nearest];
      if (nearest === "equivalent" || nearest === "projected") {
        // merged but never reached CORE
        klass = "MAX_COMMON_CLAIM_FAILURE";
      }
    }

    classCounts[klass] = (classCounts[klass] || 0) + 1;
    for (const [k, v] of Object.entries(stageHistogram)) {
      stageCounts[k] = (stageCounts[k] || 0) + v;
    }

    rows.push({
      clusterId: packet.clusterId,
      title: packet.title,
      classification: klass,
      sources: packet.sources.map((s) => ({ url: s.url, family: s.family, paras: s.paras.length })),
      factCounts: {
        a: factsA.length,
        b: factsB.length,
        aCore: factsA.filter((f) => f.role === "core").length,
        bCore: factsB.filter((f) => f.role === "core").length,
        mergedMultiAny: merged.filter((f) => f.sourceIds.length >= 2).length,
        mergedMultiCore: multiCore.length,
      },
      nearestStage: nearest,
      nearestPair: closest?.detail,
      stageHistogram,
      predicatesA: [...new Set(factsA.map((f) => f.predicate))],
      predicatesB: [...new Set(factsB.map((f) => f.predicate))],
      unextractedOverlapSentencePair: bestUnextracted,
      factsA: factsA.slice(0, 12).map(factView),
      factsB: factsB.slice(0, 12).map(factView),
    });

    console.log(
      klass.padEnd(30),
      nearest.padEnd(20),
      `A=${factsA.length}/${factsA.filter((f) => f.role === "core").length}`,
      `B=${factsB.length}/${factsB.filter((f) => f.role === "core").length}`,
      packet.title.slice(0, 52),
    );
  }

  writeFileSync(
    REPORT,
    JSON.stringify(
      { generatedAt: new Date().toISOString(), n: rows.length, classCounts, stageCounts, rows },
      null,
      2,
    ),
  );
  console.log("\n=== CLASS COUNTS ===");
  console.log(JSON.stringify(classCounts, null, 2));
  console.log("=== NEAREST-STAGE HISTOGRAM (all cross pairs) ===");
  console.log(JSON.stringify(stageCounts, null, 2));
  console.log("wrote", REPORT);
}

async function main() {
  if (process.argv.includes("--freeze") || !existsSync(SNAPSHOT)) await freeze();
  if (!process.argv.includes("--freeze-only")) analyse();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
