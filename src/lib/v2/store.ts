import { createHash } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from "fs";
import { join } from "path";
import type { V2Cluster, V2DraftArticle, V2PipelineStats } from "./types";

const ROOT = join(process.cwd(), "growth/v2/dry-run");

function ensure() {
  mkdirSync(join(ROOT, "clusters"), { recursive: true });
  mkdirSync(join(ROOT, "drafts"), { recursive: true });
  mkdirSync(join(ROOT, "ready"), { recursive: true });
  mkdirSync(join(ROOT, "rejected"), { recursive: true });
  mkdirSync(join(ROOT, "hold"), { recursive: true });
  mkdirSync(join(ROOT, "reports"), { recursive: true });
}

export function v2StoreRoot() {
  ensure();
  return ROOT;
}

export function saveCluster(cluster: V2Cluster) {
  ensure();
  const dir =
    cluster.status === "REJECTED"
      ? "rejected"
      : cluster.status === "HOLD"
        ? "hold"
        : "clusters";
  writeFileSync(join(ROOT, dir, `${cluster.clusterId}.json`), JSON.stringify(cluster, null, 2));
}

export function saveDraft(draft: V2DraftArticle) {
  ensure();
  const dir =
    draft.status === "READY"
      ? "ready"
      : draft.status === "HOLD"
        ? "hold"
        : draft.status === "REJECTED"
          ? "rejected"
          : "drafts";
  // Prefix so cluster JSON cannot overwrite draft JSON in the same folder.
  writeFileSync(join(ROOT, dir, `draft_${draft.clusterId}.json`), JSON.stringify(draft, null, 2));
}

export function listReadyDrafts(): V2DraftArticle[] {
  ensure();
  const dir = join(ROOT, "ready");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as V2DraftArticle)
    .filter((d) => Array.isArray(d.sections));
}

/** One ready draft by cluster, for the review queue. */
export function readReadyDraft(clusterId: string): V2DraftArticle | null {
  ensure();
  const file = join(ROOT, "ready", `draft_${clusterId}.json`);
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as V2DraftArticle;
  } catch {
    return null;
  }
}

/**
 * Moves a reviewed draft out of the queue and records what was decided, so the
 * same story is never offered for review twice and the decision stays auditable.
 */
export function settleReadyDraft(
  clusterId: string,
  outcome: "published" | "rejected",
  note: string,
) {
  ensure();
  mkdirSync(join(ROOT, "published"), { recursive: true });
  const draft = readReadyDraft(clusterId);
  if (!draft) return false;
  const settled = { ...draft, reviewOutcome: outcome, reviewNote: note, reviewedAt: new Date().toISOString() };
  writeFileSync(
    join(ROOT, outcome === "published" ? "published" : "rejected", `draft_${clusterId}.json`),
    JSON.stringify(settled, null, 2),
  );
  rmSync(join(ROOT, "ready", `draft_${clusterId}.json`), { force: true });
  return true;
}

export function saveStats(stats: V2PipelineStats, label = "latest") {
  ensure();
  writeFileSync(join(ROOT, "reports", `${label}.json`), JSON.stringify(stats, null, 2));
}

export function proposedSlug(title: string) {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  const suffix = createHash("sha1").update(title).digest("hex").slice(0, 4);
  return `${base}-${suffix}`;
}

export function loadPreviousClusterIds(): Set<string> {
  ensure();
  const ids = new Set<string>();
  for (const sub of ["clusters", "ready", "hold", "drafts", "rejected"]) {
    const dir = join(ROOT, sub);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (!f.endsWith(".json")) continue;
      try {
        const c = JSON.parse(readFileSync(join(dir, f), "utf8"));
        if (c.clusterId) ids.add(c.clusterId);
      } catch {
        /* ignore */
      }
    }
  }
  return ids;
}
