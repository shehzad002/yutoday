import { del, get, list, put } from "@vercel/blob";
import { createHash } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from "fs";
import { join } from "path";
import type { V2Cluster, V2DraftArticle, V2PipelineStats } from "./types";

// Vercel's filesystem is read-only outside /tmp; the review queue itself lives in Blob.
const ROOT = process.env.VERCEL
  ? join("/tmp", "yutoday-v2-dry-run")
  : join(process.cwd(), "growth/v2/dry-run");
const READY_DRAFT_PREFIX = "v2-drafts/ready/";
const SETTLED_DRAFT_PREFIX = "v2-drafts/settled/";

function blobEnabled() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function readyDraftKey(clusterId: string) {
  return `${READY_DRAFT_PREFIX}draft_${clusterId}.json`;
}

async function streamToText(stream: ReadableStream<Uint8Array> | null): Promise<string> {
  if (!stream) return "";
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function parseDraft(raw: string): V2DraftArticle | null {
  try {
    const draft = JSON.parse(raw) as V2DraftArticle;
    return Array.isArray(draft.sections) ? draft : null;
  } catch {
    return null;
  }
}

/** The desk writes to disk locally; production reads the same queue from Blob. */
function ensure() {
  try {
    mkdirSync(join(ROOT, "clusters"), { recursive: true });
    mkdirSync(join(ROOT, "drafts"), { recursive: true });
    mkdirSync(join(ROOT, "ready"), { recursive: true });
    mkdirSync(join(ROOT, "rejected"), { recursive: true });
    mkdirSync(join(ROOT, "hold"), { recursive: true });
    mkdirSync(join(ROOT, "reports"), { recursive: true });
  } catch {
    // Vercel's serverless filesystem is read-only outside /tmp — the queue lives in Blob there.
  }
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
  try {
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
  } catch (error) {
    console.error("[v2-store] local draft write failed", draft.clusterId, error);
  }
  if (draft.status === "READY") {
    void mirrorReadyDraftToBlob(draft).catch((error) =>
      console.error("[v2-store] blob draft mirror failed", draft.clusterId, error),
    );
  }
}

async function mirrorReadyDraftToBlob(draft: V2DraftArticle) {
  if (!blobEnabled()) return;
  await put(readyDraftKey(draft.clusterId), JSON.stringify(draft), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

/** Local desk output — synchronous for scripts that run on your machine. */
export function listReadyDraftsSync(): V2DraftArticle[] {
  try {
    ensure();
    const dir = join(ROOT, "ready");
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => parseDraft(readFileSync(join(dir, f), "utf8")))
      .filter((d): d is V2DraftArticle => Boolean(d));
  } catch {
    return [];
  }
}

async function listReadyDraftsFromBlob(): Promise<V2DraftArticle[]> {
  if (!blobEnabled()) return [];
  const drafts: V2DraftArticle[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: READY_DRAFT_PREFIX, cursor, limit: 100 });
    for (const item of page.blobs) {
      try {
        const result = await get(item.pathname, { access: "private", useCache: false });
        if (!result || result.statusCode !== 200) continue;
        const draft = parseDraft(await streamToText(result.stream));
        if (draft) drafts.push(draft);
      } catch {
        /* skip broken blob */
      }
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return drafts;
}

/** Ready drafts for the review queue — local disk first, then Blob on Vercel. */
export async function listReadyDrafts(): Promise<V2DraftArticle[]> {
  const local = listReadyDraftsSync();
  if (local.length) return local;
  return listReadyDraftsFromBlob();
}

function readReadyDraftLocal(clusterId: string): V2DraftArticle | null {
  try {
    ensure();
    const file = join(ROOT, "ready", `draft_${clusterId}.json`);
    if (!existsSync(file)) return null;
    return parseDraft(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

async function readReadyDraftFromBlob(clusterId: string): Promise<V2DraftArticle | null> {
  if (!blobEnabled()) return null;
  try {
    const result = await get(readyDraftKey(clusterId), { access: "private", useCache: false });
    if (result?.statusCode !== 200) return null;
    return parseDraft(await streamToText(result.stream));
  } catch {
    return null;
  }
}

/** One ready draft by cluster, for the review queue. */
export async function readReadyDraft(clusterId: string): Promise<V2DraftArticle | null> {
  return readReadyDraftLocal(clusterId) || (await readReadyDraftFromBlob(clusterId));
}

/**
 * Moves a reviewed draft out of the queue and records what was decided, so the
 * same story is never offered for review twice and the decision stays auditable.
 */
export async function settleReadyDraft(
  clusterId: string,
  outcome: "published" | "rejected",
  note: string,
): Promise<boolean> {
  const draft = await readReadyDraft(clusterId);
  if (!draft) return false;
  const settled = {
    ...draft,
    reviewOutcome: outcome,
    reviewNote: note,
    reviewedAt: new Date().toISOString(),
  };

  try {
    ensure();
    mkdirSync(join(ROOT, "published"), { recursive: true });
    writeFileSync(
      join(ROOT, outcome === "published" ? "published" : "rejected", `draft_${clusterId}.json`),
      JSON.stringify(settled, null, 2),
    );
    rmSync(join(ROOT, "ready", `draft_${clusterId}.json`), { force: true });
  } catch {
    /* local settle optional on Vercel */
  }

  if (blobEnabled()) {
    try {
      await put(`${SETTLED_DRAFT_PREFIX}${outcome}/draft_${clusterId}.json`, JSON.stringify(settled), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: true,
      });
      await del(readyDraftKey(clusterId));
    } catch (error) {
      console.error("[v2-store] blob draft settle failed", clusterId, error);
    }
  }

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
