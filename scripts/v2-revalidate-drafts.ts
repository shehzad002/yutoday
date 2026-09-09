/**
 * Re-validate existing dry-run drafts with current originality/quality gates.
 * Does not call AI or publish.
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from "fs";
import { join } from "path";
import { validateV2Draft } from "../src/lib/v2/validate";
import type { V2Cluster, V2DraftArticle } from "../src/lib/v2/types";
import { listPublicArticles } from "../src/lib/store";

const root = join(process.cwd(), "growth/v2/dry-run");
const existing = listPublicArticles().map((a) => ({ slug: a.slug, title: a.title }));

function loadCluster(clusterId: string): V2Cluster | null {
  for (const sub of ["clusters", "hold", "rejected", "ready", "drafts"]) {
    const p = join(root, sub, `${clusterId}.json`);
    if (existsSync(p)) return JSON.parse(readFileSync(p, "utf8"));
  }
  return null;
}

function sourceTextsFromDraft(draft: V2DraftArticle) {
  // Best effort: originality needs source texts; recover from claims if clean paras unavailable
  const byUrl = new Map<string, string[]>();
  for (const c of draft.claims || []) {
    for (const u of c.sourceUrls) {
      if (!byUrl.has(u)) byUrl.set(u, []);
      byUrl.get(u)!.push(c.claim);
    }
  }
  return (draft.sources || []).map((s) => ({
    url: s.url,
    title: s.title || draft.title,
    text: (byUrl.get(s.url) || []).join("\n") || draft.lead,
  }));
}

const drafts: V2DraftArticle[] = [];
for (const sub of ["hold", "rejected", "ready", "drafts"]) {
  const dir = join(root, sub);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir)) {
    if (!f.startsWith("draft_")) continue;
    drafts.push(JSON.parse(readFileSync(join(dir, f), "utf8")));
  }
}

let ready = 0;
let hold = 0;
let rejected = 0;
for (const draft of drafts) {
  const cluster = loadCluster(draft.clusterId);
  if (!cluster) {
    console.log("skip no cluster", draft.clusterId);
    continue;
  }
  const validated = validateV2Draft(draft, cluster, existing, sourceTextsFromDraft(draft));
  const outDir =
    validated.draft.status === "READY"
      ? "ready"
      : validated.draft.status === "HOLD"
        ? "hold"
        : "rejected";
  mkdirSync(join(root, outDir), { recursive: true });
  writeFileSync(join(root, outDir, `draft_${draft.clusterId}.json`), JSON.stringify(validated.draft, null, 2));
  if (validated.ok) {
    ready += 1;
    console.log("READY", validated.draft.qualityScore, validated.draft.title.slice(0, 70));
  } else if (validated.draft.status === "HOLD") {
    hold += 1;
    console.log("HOLD", validated.draft.qualityScore, (validated.draft.holdReason || "").slice(0, 80));
  } else {
    rejected += 1;
    console.log("REJECTED", validated.draft.qualityScore, (validated.draft.holdReason || "").slice(0, 80));
  }
}

console.log({ total: drafts.length, ready, hold, rejected });
