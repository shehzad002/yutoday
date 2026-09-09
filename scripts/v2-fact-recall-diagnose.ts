/**
 * Diagnose fact-graph recall on the 19 two-source research_more packets.
 * STOP BEFORE WRITING. No integrity gate changes.
 *
 * Run: npx tsx scripts/v2-fact-recall-diagnose.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { researchCluster } from "../src/lib/v2/research";
import { buildEventObject } from "../src/lib/v2/event";
import {
  assessEntailment,
  claimsSemanticallyEquivalent,
  numericConflict,
  passageMatchesEvent,
  validateSpoStructure,
  type EnrichedAtomicFact,
} from "../src/lib/v2/fact-integrity";
import { buildAtomicFacts, type AtomicFact } from "../src/lib/v2/facts";
import type { V2Cluster } from "../src/lib/v2/types";

type FailClass =
  | "NO_CORE_EXTRACTED"
  | "OVER_STRICT_SPO"
  | "ENTAILMENT_REJECT"
  | "PASSAGE_EVENT_REJECT"
  | "ENTITY_MISMATCH"
  | "PREDICATE_EQUIVALENCE_MISS"
  | "OBJECT_EQUIVALENCE_MISS"
  | "NUMERIC_BINDING_MISS"
  | "TEMPORAL_MISMATCH"
  | "LOCATION_MISMATCH"
  | "SOURCE_INDEPENDENCE"
  | "REAL_NO_SHARED_CORE"
  | "OTHER";

function loadEnvFiles() {
  for (const file of [".env.v2.tmp", ".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (!match || process.env[match[1].trim()]) continue;
      process.env[match[1].trim()] = match[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

function loadNineteen(): V2Cluster[] {
  const holdDir = join(process.cwd(), "growth/v2/dry-run/hold");
  const ids = JSON.parse(
    readFileSync(join(process.cwd(), "growth/v2/fact-recall-19-ids.json"), "utf8"),
  ) as string[];
  return ids.map((id) => JSON.parse(readFileSync(join(holdDir, `${id}.json`), "utf8")) as V2Cluster);
}

function classifyMergeFail(a: AtomicFact, b: AtomicFact): FailClass {
  const predA = a.predicate.toLowerCase();
  const predB = b.predicate.toLowerCase();
  if (predA !== predB) {
    // near-synonyms that should merge but don't?
    const groups = [
      ["cut", "announced"],
      ["won", "lost", "scored_or_defeated"],
      ["announced", "warned", "ordered", "approved", "banned"],
      ["charged", "arrested", "sentenced"],
    ];
    const sameGroup = groups.some((g) => g.includes(predA) && g.includes(predB));
    if (sameGroup || predA !== predB) return "PREDICATE_EQUIVALENCE_MISS";
  }
  const entA = (a.entityCanonical || a.subject).toLowerCase();
  const entB = (b.entityCanonical || b.subject).toLowerCase();
  const entOverlap =
    entA === entB ||
    entA.split(" ").some((t) => t.length >= 4 && entB.includes(t)) ||
    entB.split(" ").some((t) => t.length >= 4 && entA.includes(t));
  if (!entOverlap) return "ENTITY_MISMATCH";
  if (a.entityAmbiguous || b.entityAmbiguous) return "ENTITY_MISMATCH";
  const nc = numericConflict(a as EnrichedAtomicFact, b as EnrichedAtomicFact);
  if (nc) return "NUMERIC_BINDING_MISS";
  if (a.location && b.location) {
    const la = a.location.toLowerCase();
    const lb = b.location.toLowerCase();
    if (!(la.includes(lb.slice(0, 5)) || lb.includes(la.slice(0, 5)) || la === lb)) {
      return "LOCATION_MISMATCH";
    }
  }
  if (a.date && b.date && a.date.toLowerCase() !== b.date.toLowerCase()) {
    // soft — may still merge
  }
  // If predicates+entities match but claimsSemanticallyEquivalent still false → object
  if (predA === predB && entOverlap) return "OBJECT_EQUIVALENCE_MISS";
  return "OTHER";
}

function classifyPacket(packet: {
  factsA: AtomicFact[];
  factsB: AtomicFact[];
  allFacts: AtomicFact[];
  healthReason: string;
  eventPurityPass: boolean;
  multiCore: number;
  mergeAttempts: { a: string; b: string; ok: boolean; failClass?: FailClass }[];
}): { primary: FailClass; reasons: string[] } {
  const reasons: string[] = [];
  const coreA = packet.factsA.filter((f) => f.role === "core");
  const coreB = packet.factsB.filter((f) => f.role === "core");
  if (!coreA.length && !coreB.length) {
    return { primary: "NO_CORE_EXTRACTED", reasons: ["no CORE from either source"] };
  }
  if (!coreA.length || !coreB.length) {
    reasons.push(`CORE only on one side A=${coreA.length} B=${coreB.length}`);
  }
  if (/event_purity/.test(packet.healthReason)) {
    return { primary: "OTHER", reasons: [`event_purity:${packet.healthReason}`] };
  }
  if (/FACT_CONFLICT/.test(packet.healthReason)) {
    return { primary: "NUMERIC_BINDING_MISS", reasons: [packet.healthReason] };
  }
  if (packet.multiCore >= 1) {
    return { primary: "OTHER", reasons: ["unexpected multi-core present"] };
  }

  const fails = packet.mergeAttempts.filter((m) => !m.ok && m.failClass);
  const counts: Record<string, number> = {};
  for (const f of fails) {
    counts[f.failClass!] = (counts[f.failClass!] || 0) + 1;
  }
  // Cross-source same-predicate pairs that almost match
  const crossPredSame = fails.filter((f) => f.failClass === "PREDICATE_EQUIVALENCE_MISS").length;
  const crossEnt = fails.filter((f) => f.failClass === "ENTITY_MISMATCH").length;
  const crossObj = fails.filter((f) => f.failClass === "OBJECT_EQUIVALENCE_MISS").length;

  if (!fails.length && (coreA.length === 0 || coreB.length === 0)) {
    return { primary: "NO_CORE_EXTRACTED", reasons: reasons.length ? reasons : ["asymmetric CORE"] };
  }
  if (!fails.length) {
    // Have cores on both sides but no merge attempts classified — predicates never aligned
    const predsA = new Set(coreA.map((f) => f.predicate));
    const predsB = new Set(coreB.map((f) => f.predicate));
    const overlap = [...predsA].filter((p) => predsB.has(p));
    if (!overlap.length) {
      return {
        primary: "PREDICATE_EQUIVALENCE_MISS",
        reasons: [`no shared CORE predicates A=[${[...predsA]}] B=[${[...predsB]}]`],
      };
    }
    return { primary: "REAL_NO_SHARED_CORE", reasons: ["cores exist but no merge candidates"] };
  }

  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const top = ranked[0]?.[0] as FailClass;
  reasons.push(...ranked.map(([k, v]) => `${k}=${v}`));
  if (crossPredSame + crossEnt + crossObj === 0 && coreA.length && coreB.length) {
    // cores exist, merge fails empty of classification — real?
  }
  return { primary: top || "OTHER", reasons };
}

async function main() {
  loadEnvFiles();
  process.env.V2_DRY_RUN = "true";
  process.env.V2_AUTO_PUBLISH = "false";

  const outDir = join(process.cwd(), "growth/v2/fact-recall-diagnose");
  mkdirSync(outDir, { recursive: true });

  const clusters = loadNineteen();
  const packets: Record<string, unknown>[] = [];
  const classCounts: Record<string, number> = {};

  for (const cluster of clusters) {
    console.log("\n===", cluster.clusterId, cluster.title.slice(0, 70));
    const research = await researchCluster(cluster);
    if (!research.ok || research.cleanBySource.length < 2) {
      const row = {
        clusterId: cluster.clusterId,
        title: cluster.title,
        researchOk: false,
        failure: research.failure || research.dropReason,
        primaryClass: "SOURCE_INDEPENDENCE" as FailClass,
      };
      packets.push(row);
      classCounts.SOURCE_INDEPENDENCE = (classCounts.SOURCE_INDEPENDENCE || 0) + 1;
      writeFileSync(join(outDir, `${cluster.clusterId}.json`), JSON.stringify(row, null, 2));
      continue;
    }

    const sources = research.cleanBySource.slice(0, 2);
    const sourceA = sources[0];
    const sourceB = sources[1];
    const eventEntities = [
      ...(cluster.eventSpine?.primaryEntities || []),
      ...(cluster.entities || []).slice(0, 8),
    ].filter(Boolean) as string[];

    const factsA = buildAtomicFacts({
      cleanBySource: [sourceA],
      eventTitle: cluster.title,
      eventEntities,
      eventId: cluster.clusterId,
    });
    const factsB = buildAtomicFacts({
      cleanBySource: [sourceB],
      eventTitle: cluster.title,
      eventEntities,
      eventId: cluster.clusterId,
    });
    const allFacts = buildAtomicFacts({
      cleanBySource: research.cleanBySource,
      eventTitle: cluster.title,
      eventEntities,
      eventId: cluster.clusterId,
    });

    // Instrument pairwise merge attempts across sources for CORE candidates
    const mergeAttempts: {
      a: string;
      b: string;
      predA: string;
      predB: string;
      subjA: string;
      subjB: string;
      ok: boolean;
      failClass?: FailClass;
      equiv: boolean;
    }[] = [];
    for (const a of factsA.filter((f) => f.role === "core" || f.role === "detail" || f.role === "status")) {
      for (const b of factsB.filter((f) => f.role === "core" || f.role === "detail" || f.role === "status")) {
        const equiv = claimsSemanticallyEquivalent(a as EnrichedAtomicFact, b as EnrichedAtomicFact);
        const nc = numericConflict(a as EnrichedAtomicFact, b as EnrichedAtomicFact);
        const ok = equiv && !nc;
        mergeAttempts.push({
          a: a.claim,
          b: b.claim,
          predA: a.predicate,
          predB: b.predicate,
          subjA: a.subject,
          subjB: b.subject,
          ok,
          equiv,
          failClass: ok ? undefined : classifyMergeFail(a, b),
        });
      }
    }

    // Extraction rejection sampling — why sentences didn't become facts
    const extractRejects: { source: string; sentence: string; reason: string }[] = [];
    for (const block of [sourceA, sourceB]) {
      for (const para of block.paras.slice(0, 8)) {
        for (const sent of para
          .split(/[.!?]+/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 35 && s.length <= 360)
          .slice(0, 4)) {
          const entities = (sent.match(/\b[A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*){0,4}\b/g) || []).slice(
            0,
            3,
          );
          const subject = entities[0] || sent.split(/\s+/).slice(0, 4).join(" ");
          // lightweight SPO probe using validate + passage
          const spo = validateSpoStructure({
            subject,
            predicate: "announced",
            object: sent.split(/\s+/).slice(4, 10).join(" ") || "placeholder object",
            sentence: sent,
          });
          if (!spo.ok) {
            extractRejects.push({ source: block.url, sentence: sent.slice(0, 160), reason: `SPO:${spo.reason}` });
            continue;
          }
          const em = passageMatchesEvent({
            passage: sent,
            eventTitle: cluster.title,
            eventEntities,
          });
          if (eventEntities.length && !em.ok) {
            extractRejects.push({
              source: block.url,
              sentence: sent.slice(0, 160),
              reason: `PASSAGE_EVENT:${em.score}`,
            });
          }
        }
      }
    }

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

    const health = event.factDominance?.factGraphHealth;
    const classified = classifyPacket({
      factsA,
      factsB,
      allFacts,
      healthReason: health?.reason || event.factDominance?.reason || "unknown",
      eventPurityPass: health?.eventPurityPass ?? true,
      multiCore: health?.multiSupportedCoreFacts ?? 0,
      mergeAttempts,
    });
    classCounts[classified.primary] = (classCounts[classified.primary] || 0) + 1;

    const row = {
      clusterId: cluster.clusterId,
      title: cluster.title,
      researchOk: true,
      sourceA: { url: sourceA.url, paras: sourceA.paras.length, sample: sourceA.paras[0]?.slice(0, 280) },
      sourceB: { url: sourceB.url, paras: sourceB.paras.length, sample: sourceB.paras[0]?.slice(0, 280) },
      eventSpine: cluster.eventSpine,
      factsA: factsA.map((f) => ({
        role: f.role,
        claim: f.claim,
        subject: f.subject,
        predicate: f.predicate,
        object: f.object,
        entailment: f.entailment,
        nums: f.numericValues,
      })),
      factsB: factsB.map((f) => ({
        role: f.role,
        claim: f.claim,
        subject: f.subject,
        predicate: f.predicate,
        object: f.object,
        entailment: f.entailment,
        nums: f.numericValues,
      })),
      candidateCore: allFacts
        .filter((f) => f.role === "core")
        .map((f) => ({
          claim: f.claim,
          sources: f.sourceIds.length,
          entailment: f.entailment,
          integrity: f.integrityConfidence,
          eventMatch: f.eventMatchScore,
          conflicts: f.conflicts,
        })),
      multiSupportedAny: allFacts.filter((f) => f.sourceIds.length >= 2).map((f) => f.claim),
      mergeAttempts: mergeAttempts.filter((m) => m.ok || m.failClass).slice(0, 40),
      mergeOkCount: mergeAttempts.filter((m) => m.ok).length,
      extractRejectSample: extractRejects.slice(0, 12),
      factDominance: event.factDominance,
      factSupport: event.factSupport,
      factGraphValid: Boolean(event.factSupport?.factGraphValid || health?.factGraphValid),
      rejectionReason: health?.reason || event.factDominance?.reason,
      primaryClass: classified.primary,
      classReasons: classified.reasons,
      // Full passages for human gold (truncated)
      passagesA: sourceA.paras.slice(0, 6).map((p) => p.slice(0, 500)),
      passagesB: sourceB.paras.slice(0, 6).map((p) => p.slice(0, 500)),
    };

    packets.push(row);
    writeFileSync(join(outDir, `${cluster.clusterId}.json`), JSON.stringify(row, null, 2));
    console.log(
      " ",
      classified.primary,
      "| facts",
      allFacts.length,
      "core",
      allFacts.filter((f) => f.role === "core").length,
      "multi",
      allFacts.filter((f) => f.sourceIds.length >= 2).length,
      "|",
      health?.reason || event.factDominance?.reason,
    );
  }

  const summary = {
    n: packets.length,
    classCounts,
    packets: packets.map((p) => ({
      id: (p as { clusterId: string }).clusterId,
      title: (p as { title: string }).title,
      primaryClass: (p as { primaryClass: string }).primaryClass,
      rejectionReason: (p as { rejectionReason?: string }).rejectionReason,
      factGraphValid: (p as { factGraphValid?: boolean }).factGraphValid,
      mergeOkCount: (p as { mergeOkCount?: number }).mergeOkCount,
      coreCount: ((p as { candidateCore?: unknown[] }).candidateCore || []).length,
      multiAny: ((p as { multiSupportedAny?: unknown[] }).multiSupportedAny || []).length,
    })),
  };
  writeFileSync(join(outDir, "SUMMARY.json"), JSON.stringify(summary, null, 2));
  console.log("\n=== CLASS COUNTS ===");
  console.log(JSON.stringify(classCounts, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
