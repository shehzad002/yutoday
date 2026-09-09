import { listKeptNewsSlugs } from "../keep-pages";
import { listPublicArticles } from "../store";
import { clusterDiscoveredItems } from "./cluster";
import {
  v2AutoPublishEnabled,
  v2DryRunEnabled,
  v2MaxResearchPerRun,
  v2MonthlyBudgetUsd,
} from "./config";
import { discoverV2Stories } from "./discover";
import { assessSufficientFacts } from "./facts-gate";
import { checkKeeperConflict } from "./keeper-guard";
import { resetV2AiUsage, v2AiUsage } from "./mistral";
import { publishV2Article } from "./publish";
import { clusterResearchPriority, researchCluster } from "./research";
import { countIndependentSources } from "./syndication";
import { saveCluster, saveDraft, saveStats } from "./store";
import type { V2PipelineStats } from "./types";
import { suggestInternalLinks, validateV2Draft } from "./validate";
import { writeV2Draft, improveQualityNearMiss } from "./write";
import { sanitizeAtomicFactsForWriter } from "./writer-input";

export type V2RunOptions = {
  maxDiscover?: number;
  maxResearch?: number;
  skipWrite?: boolean;
};

function emptyStats(): V2PipelineStats {
  return {
    discovered: 0,
    countryRejected: 0,
    duplicateClustered: 0,
    lowImportance: 0,
    poorSource: 0,
    opinionRejected: 0,
    insufficientFacts: 0,
    keeperConflicts: 0,
    researched: 0,
    drafts: 0,
    validationFailures: 0,
    originalityHolds: 0,
    sourceDominanceHolds: 0,
    researchMoreHolds: 0,
    ready: 0,
    published: 0,
    held: 0,
    avgQuality: 0,
    aiCalls: 0,
    estimatedAiCostUsd: 0,
    discovered_US: 0,
    discovered_UK: 0,
    discovered_CA: 0,
    discovered_AU: 0,
    ready_US: 0,
    ready_UK: 0,
    ready_CA: 0,
    ready_AU: 0,
    notes: [],
    warnings: [],
  };
}

function balanceResearchQueue<T extends { primaryCountry: string; importance: number; categoryHint?: string }>(
  active: T[],
  cap: number,
) {
  const byCountry: Record<string, T[]> = { US: [], UK: [], CA: [], AU: [], INTL: [], OTHER: [] };
  for (const c of active) {
    const k = byCountry[c.primaryCountry] ? c.primaryCountry : "OTHER";
    byCountry[k].push(c);
  }
  for (const k of Object.keys(byCountry)) {
    byCountry[k].sort((a, b) => b.importance - a.importance);
  }
  const out: T[] = [];
  const order = ["US", "UK", "CA", "AU", "INTL", "OTHER"];
  let i = 0;
  while (out.length < cap) {
    let added = false;
    for (const k of order) {
      if (out.length >= cap) break;
      const bucket = byCountry[k];
      if (bucket && bucket.length) {
        // soft politics throttle: skip politics if already >40% of queue
        const next = bucket[0];
        const polShare = out.filter((x) => x.categoryHint === "politics").length / Math.max(1, out.length);
        if (next.categoryHint === "politics" && polShare > 0.4 && bucket.length > 1) {
          const alt = bucket.find((x) => x.categoryHint !== "politics");
          if (alt) {
            out.push(alt);
            byCountry[k] = bucket.filter((x) => x !== alt);
            added = true;
            continue;
          }
        }
        out.push(bucket.shift()!);
        added = true;
      }
    }
    if (!added) break;
    i += 1;
    if (i > cap * 4) break;
  }
  return out;
}

export async function runV2Pipeline(options: V2RunOptions = {}): Promise<V2PipelineStats> {
  resetV2AiUsage();
  const stats = emptyStats();
  stats.notes.push(`DRY_RUN=${v2DryRunEnabled()}`);
  stats.notes.push(`AUTO_PUBLISH=${v2AutoPublishEnabled()}`);
  stats.notes.push(`keepers_protected=${listKeptNewsSlugs().length}`);
  stats.notes.push("V2_ALLOW_DESK_COMPILE=" + (process.env.V2_ALLOW_DESK_COMPILE === "true"));

  const discovery = await discoverV2Stories();
  stats.notes.push(...discovery.stats.notes);
  stats.warnings.push(...discovery.stats.warnings);
  stats.discovered_US = discovery.stats.discovered_US;
  stats.discovered_UK = discovery.stats.discovered_UK;
  stats.discovered_CA = discovery.stats.discovered_CA;
  stats.discovered_AU = discovery.stats.discovered_AU;
  stats.notes.push(`discovery_categories=${JSON.stringify(discovery.stats.byCategory)}`);

  let items = discovery.items;
  if (options.maxDiscover && items.length > options.maxDiscover) {
    items = items.slice(0, options.maxDiscover);
    stats.notes.push(`discovery_capped=${options.maxDiscover}`);
  }
  stats.discovered = items.length;

  const { clusters, countryRejected, opinionRejected } = clusterDiscoveredItems(items);
  stats.countryRejected = countryRejected;
  stats.opinionRejected = opinionRejected;
  stats.duplicateClustered = Math.max(0, items.length - clusters.length);

  const existing = listPublicArticles().map((a) => ({
    slug: a.slug,
    title: a.title,
    sourceUrl: a.sourceUrl,
    category: a.category,
  }));

  const active = clusters.filter((c) => c.status === "CLUSTERED");
  for (const c of clusters) {
    if (c.rejectReason === "importance") stats.lowImportance += 1;
    if (c.rejectReason === "source") stats.poorSource += 1;
    saveCluster(c);
  }

  active.sort((a, b) => clusterResearchPriority(b) - clusterResearchPriority(a));
  const researchCap = options.maxResearch ?? v2MaxResearchPerRun();
  const toResearch = balanceResearchQueue(active, researchCap);
  stats.notes.push(`research_queue=${toResearch.length}/${active.length}`);

  const qualities: number[] = [];
  let researchAttempts = 0;
  let sourceSearchTotal = 0;
  let twoSourceOk = 0;
  let sameEventPassTotal = 0;
  let sameEventRejectTotal = 0;
  let conflictingFactsTotal = 0;
  let thirdSourceSearchesTotal = 0;
  let thirdSourceRecoveriesTotal = 0;

  for (const cluster of toResearch) {
    try {
      const usage = v2AiUsage();
      if (usage.estimatedAiCostUsd > v2MonthlyBudgetUsd()) {
        cluster.status = "HOLD";
        cluster.rejectReason = "budget";
        cluster.rejectDetail = "monthly_budget_ceiling";
        saveCluster(cluster);
        stats.held += 1;
        stats.notes.push("budget_ceiling_hit");
        break;
      }

      const conflict = checkKeeperConflict(cluster, existing);
      if (conflict.conflict) {
        cluster.status = "HOLD";
        cluster.rejectReason = "keeper_conflict";
        cluster.rejectDetail = conflict.detail;
        saveCluster(cluster);
        stats.keeperConflicts += 1;
        stats.held += 1;
        continue;
      }

      const preFacts = assessSufficientFacts({
        title: cluster.title,
        snippets: cluster.sources.flatMap((s) =>
          [s.title || "", s.description || "", s.name].filter(Boolean),
        ),
      });
      const allowResearchProbe =
        cluster.bestTier === "A" ||
        cluster.bestTier === "B" ||
        (cluster.bestTier === "C" && cluster.sources.length >= 2) ||
        cluster.sources.length >= 2;
      if (!preFacts.pass && !allowResearchProbe) {
        cluster.status = "REJECTED";
        cluster.rejectReason = "insufficient_facts";
        cluster.rejectDetail = preFacts.reason;
        saveCluster(cluster);
        stats.insufficientFacts += 1;
        continue;
      }

      cluster.status = "RESEARCHING";
      saveCluster(cluster);

      const indiePre = countIndependentSources(cluster.sources);
      // Still allow research for single-source seeds — event search may find independents
      researchAttempts += 1;
      const research = await researchCluster(cluster);
      sourceSearchTotal += research.sourceSearches || 0;
      sameEventPassTotal += research.sameEventPass || 0;
      sameEventRejectTotal += research.sameEventReject || 0;
      conflictingFactsTotal += research.conflictingFacts || 0;
      thirdSourceSearchesTotal += research.thirdSourceSearches || 0;
      thirdSourceRecoveriesTotal += research.thirdSourceRecoveries || 0;
      // Persist pair diagnostics for precision audits
      if (research.sameEventPairs?.length) {
        (cluster as { sameEventPairs?: unknown }).sameEventPairs = research.sameEventPairs.map((p) => ({
          ok: p.ok,
          confidence: p.same_event_confidence,
          evidence: p.same_event_evidence,
          conflicts: p.same_event_conflicts,
          reason: p.reason,
          pairKind: p.pairKind,
          titleA: p.titleA,
          titleB: p.titleB,
        }));
        (cluster as { eventSpine?: unknown }).eventSpine = research.eventSpine;
        (cluster as { dropReason?: string }).dropReason = research.dropReason;
        (cluster as { thirdSourceSearches?: number }).thirdSourceSearches = research.thirdSourceSearches;
        (cluster as { thirdSourceRecoveries?: number }).thirdSourceRecoveries = research.thirdSourceRecoveries;
      }
      if (research.ok) twoSourceOk += 1;
      if (!research.ok) {
        cluster.status = "HOLD";
        if (research.failure?.startsWith("RESEARCH_MORE") || research.failure?.includes("same_event")) {
          cluster.rejectReason = "research_more";
          stats.researchMoreHolds += 1;
        } else if (research.failure === "CONFLICTING_FACTS") {
          cluster.rejectReason = "conflicting_facts";
          stats.researchMoreHolds += 1;
        } else {
          cluster.rejectReason = "research_failed";
        }
        cluster.rejectDetail = research.failure;
        saveCluster(cluster);
        stats.held += 1;
        continue;
      }

      const postFacts = assessSufficientFacts({
        title: cluster.title,
        snippets: research.snippets,
      });
      if (!postFacts.pass) {
        cluster.status = "REJECTED";
        cluster.rejectReason = "insufficient_facts";
        cluster.rejectDetail = postFacts.reason;
        saveCluster(cluster);
        stats.insufficientFacts += 1;
        continue;
      }
      stats.researched += 1;

      if (options.skipWrite) {
        cluster.status = "HOLD";
        cluster.rejectDetail = "skip_write_mode";
        saveCluster(cluster);
        stats.held += 1;
        continue;
      }

      const written = await writeV2Draft(cluster, research);
      if (!written.draft) {
        cluster.status = "HOLD";
        if (written.failure?.includes("FACT_GRAPH")) {
          cluster.rejectReason = "fact_graph";
          stats.researchMoreHolds += 1;
        } else if (written.failure?.startsWith("RESEARCH_MORE")) {
          cluster.rejectReason = "research_more";
          stats.researchMoreHolds += 1;
        } else if (written.failure?.includes("SOURCE_DOMINANT")) {
          cluster.rejectReason = "source_dominant";
          stats.sourceDominanceHolds += 1;
        } else if (
          written.failure?.includes("TITLE_FACT") ||
          written.failure?.includes("CONFLICTING_FACTS")
        ) {
          cluster.rejectReason = "title_fact";
          stats.researchMoreHolds += 1;
        } else if (
          written.failure?.includes("SOURCE") ||
          written.failure?.includes("FACT") ||
          written.failure?.includes("NEED_MORE")
        ) {
          cluster.rejectReason = "insufficient_facts";
        } else {
          cluster.rejectReason = "generation_failed";
        }
        cluster.rejectDetail = written.failure;
        saveCluster(cluster);
        stats.held += 1;
        continue;
      }
      stats.drafts += 1;

      written.draft.internalLinks = suggestInternalLinks(written.draft, existing, 3);
      const sourceTexts = research.cleanBySource.map((s) => ({
        url: s.url,
        title: s.title || cluster.title,
        text: s.paras.join("\n"),
      }));
      let validated = validateV2Draft(written.draft, cluster, existing, sourceTexts);

      // Quality near-miss 82–83: one attempt to weave unused verified facts (never lower floor)
      if (
        !validated.ok &&
        validated.failures.some((f) => f.startsWith("quality_below_threshold")) &&
        validated.draft.qualityScore >= 82 &&
        validated.draft.qualityScore <= 83
      ) {
        const usedText = `${validated.draft.lead}\n${validated.draft.sections.map((s) => s.body).join("\n")}`.toLowerCase();
        const unused = sanitizeAtomicFactsForWriter(validated.draft.event?.atomicFacts || [])
          .filter((f) => {
            const key = `${f.subject} ${f.object}`.toLowerCase();
            const tokens = key.split(/\s+/).filter((t) => t.length > 3).slice(0, 4);
            return tokens.length >= 2 && !tokens.every((t) => usedText.includes(t));
          })
          .slice(0, 5)
          .map((f) => `${f.subject} | ${f.predicate} | ${f.object}`);
        if (unused.length) {
          const improved = await improveQualityNearMiss({
            draft: validated.draft,
            unusedFactLines: unused,
          });
          if (improved) {
            validated = validateV2Draft(improved, cluster, existing, sourceTexts);
          }
        }
      }

      qualities.push(validated.draft.qualityScore);

      if (!validated.ok) {
        stats.validationFailures += 1;
        if (validated.failures.some((f) => f.includes("SOURCE_DERIVATIVE") || f.includes("TITLE_DERIVATIVE"))) {
          stats.originalityHolds += 1;
        }
        if (validated.draft.status === "HOLD") stats.held += 1;
        saveDraft(validated.draft);
        cluster.status = validated.draft.status;
        saveCluster(cluster);
        continue;
      }

      validated.draft.status = "READY";
      if (v2DryRunEnabled() || !v2AutoPublishEnabled()) {
        validated.draft.holdReason = "awaiting_activation";
      }
      saveDraft(validated.draft);
      cluster.status = "READY";
      saveCluster(cluster);
      stats.ready += 1;
      if (validated.draft.primaryCountry === "US") stats.ready_US += 1;
      if (validated.draft.primaryCountry === "UK") stats.ready_UK += 1;
      if (validated.draft.primaryCountry === "CA") stats.ready_CA += 1;
      if (validated.draft.primaryCountry === "AU") stats.ready_AU += 1;

      const pub = await publishV2Article(validated.draft);
      if (pub.published) stats.published += 1;
      else stats.notes.push(`publish_blocked:${pub.reason}`);
    } catch (error) {
      cluster.status = "HOLD";
      cluster.rejectReason = "other";
      cluster.rejectDetail = error instanceof Error ? error.message.slice(0, 180) : "unknown_error";
      saveCluster(cluster);
      stats.held += 1;
      stats.notes.push(`cluster_error:${cluster.clusterId}`);
    }
  }

  const usage = v2AiUsage();
  stats.aiCalls = usage.aiCalls;
  stats.estimatedAiCostUsd = Number(usage.estimatedAiCostUsd.toFixed(4));
  stats.avgQuality = qualities.length
    ? Number((qualities.reduce((a, b) => a + b, 0) / qualities.length).toFixed(1))
    : 0;
  stats.notes.push(
    `research_attempts=${researchAttempts};source_searches=${sourceSearchTotal};two_source_ok=${twoSourceOk};same_event_pass=${sameEventPassTotal};same_event_reject=${sameEventRejectTotal};conflicting_facts=${conflictingFactsTotal};third_source_searches=${thirdSourceSearchesTotal};third_source_recoveries=${thirdSourceRecoveriesTotal};source_dominance_holds=${stats.sourceDominanceHolds};research_more=${stats.researchMoreHolds}`,
  );

  saveStats(stats, "latest");
  saveStats(stats, new Date().toISOString().slice(0, 10));
  return stats;
}
