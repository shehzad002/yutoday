/**
 * Frozen source evidence for archived gold/recovery replays.
 * Live web availability must not decide extraction regression.
 */
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { classifySourceTier } from "./sources";
import { sourceFamily } from "./syndication";
import { buildAtomicFacts, computeFactSupportStats, type EnrichedAtomicFact } from "./facts";
import {
  CORE_ALLOWED_PAGE_ZONES,
  extractSourcePassages,
  fetchSourceHtml,
  type SourcePassage,
} from "../source-article";
import { stripScrapeChromeParagraphs } from "./chrome";

export const ARCHIVED_SNAPSHOT_PATH = "growth/v2/snapshots/archived-regression-packets.json";

export type ArchivedSourceEvidence = {
  url: string;
  name: string;
  family: string;
  tier?: string;
  paras: string[];
  passages: SourcePassage[];
};

export type ExpectedCore = {
  subject: string;
  predicate: string;
  object: string;
};

export type ArchivedRegressionPacket = {
  id: string;
  kind: "recovery" | "gold_true_reject" | "archived_other";
  /** Why a packet was moved between kinds, recorded at the time of the audit. */
  auditNote?: string;
  clusterId: string;
  title: string;
  gold?: "TRUE_REJECT" | "FALSE_REJECT" | "UNKNOWN";
  expectedMultiCore: ExpectedCore[];
  sources: ArchivedSourceEvidence[];
};

export type ArchivedSnapshotFile = {
  generatedAt: string;
  note: string;
  packets: ArchivedRegressionPacket[];
};

export type LiveRetrievalOutcome =
  | "ok"
  | "html_empty"
  | "changed_content"
  | "passage_unavailable"
  | "blocked_or_thin";

function titleEntities(title: string): string[] {
  const named = title.match(/[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}/g) || [];
  const extra = ["NFL", "UK", "US", "UN", "DOE", "EU"].filter((e) => title.includes(e));
  return [...new Set([...named, ...extra])].filter((e) => e.length >= 3).slice(0, 12);
}

export function loadArchivedSnapshots(root = process.cwd()): ArchivedSnapshotFile {
  const path = join(root, ARCHIVED_SNAPSHOT_PATH);
  if (!existsSync(path)) {
    throw new Error(`missing frozen snapshot file: ${ARCHIVED_SNAPSHOT_PATH}`);
  }
  return JSON.parse(readFileSync(path, "utf8")) as ArchivedSnapshotFile;
}

export function snapshotByClusterId(file: ArchivedSnapshotFile): Map<string, ArchivedRegressionPacket> {
  return new Map(file.packets.map((p) => [p.clusterId, p]));
}

export function extractFromFrozenPacket(packet: ArchivedRegressionPacket): {
  facts: EnrichedAtomicFact[];
  verifiedMulti: number;
  multiCore: EnrichedAtomicFact[];
  dominantSourceRatio: number;
} {
  const facts = buildAtomicFacts({
    eventTitle: packet.title,
    eventEntities: titleEntities(packet.title),
    cleanBySource: packet.sources
      .filter((s) => s.paras.length)
      .map((s) => ({
        url: s.url,
        paras: s.paras,
        passages: s.passages,
        tier: classifySourceTier(s.url, s.name),
        title: s.name,
      })),
  });
  const stats = computeFactSupportStats(facts, new Set(packet.sources.map((s) => s.url)));
  const multiCore = facts.filter((f) => f.role === "core" && f.sourceIds.length >= 2);
  return {
    facts,
    verifiedMulti: stats.verifiedMultiSupportedCoreFacts,
    multiCore,
    dominantSourceRatio: stats.dominantSourceRatio,
  };
}

export function expectedCoreMatches(facts: EnrichedAtomicFact[], expected: ExpectedCore[]): boolean {
  if (!expected.length) return facts.filter((f) => f.role === "core" && f.sourceIds.length >= 2).length === 0;
  return expected.every((exp) =>
    facts.some((f) => {
      if (f.role !== "core" || f.sourceIds.length < 2) return false;
      const subj = (f.subject || "").toLowerCase();
      const pred = (f.predicate || "").toLowerCase();
      const obj = (f.object || "").toLowerCase();
      const wantSubj = exp.subject.toLowerCase();
      const altSubj = wantSubj === "south park" ? "trey parker" : wantSubj === "trey parker" ? "south park" : "";
      const subjectOk = subj.includes(wantSubj) || (altSubj && subj.includes(altSubj));
      return subjectOk && pred === exp.predicate.toLowerCase() && obj.includes(exp.object.toLowerCase().split(" ")[0]);
    }),
  );
}

function normalizeForCompare(text: string) {
  return text.toLowerCase().replace(/[“”"‘’]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
}

export async function liveRetrievalCheck(
  source: ArchivedSourceEvidence,
): Promise<{
  url: string;
  success: boolean;
  outcome: LiveRetrievalOutcome;
  classification: "OK" | "RETRIEVAL_FAILURE" | "CONTENT_CHANGED";
  htmlLen: number;
  clean: number;
}> {
  const html = await fetchSourceHtml(source.url);
  if (!html) {
    return {
      url: source.url,
      success: false,
      outcome: "html_empty",
      classification: "RETRIEVAL_FAILURE",
      htmlLen: 0,
      clean: 0,
    };
  }
  const passages = extractSourcePassages(html);
  const allowed = passages.filter((p) => CORE_ALLOWED_PAGE_ZONES.has(p.pageZone));
  const { clean } = stripScrapeChromeParagraphs(allowed.length ? allowed.map((p) => p.text) : passages.map((p) => p.text));
  if (!clean.length) {
    return {
      url: source.url,
      success: false,
      outcome: "passage_unavailable",
      classification: "RETRIEVAL_FAILURE",
      htmlLen: html.length,
      clean: 0,
    };
  }
  const frozenNeedle = normalizeForCompare(source.paras[0] || "");
  const stillPresent = Boolean(frozenNeedle) && clean.some((p) => normalizeForCompare(p).includes(frozenNeedle.slice(0, 36)));
  if (!stillPresent) {
    return {
      url: source.url,
      success: true,
      outcome: "changed_content",
      classification: "CONTENT_CHANGED",
      htmlLen: html.length,
      clean: clean.length,
    };
  }
  return {
    url: source.url,
    success: true,
    outcome: "ok",
    classification: "OK",
    htmlLen: html.length,
    clean: clean.length,
  };
}

export function familyFor(url: string, name: string) {
  return sourceFamily(url, name);
}
