/**
 * Source-acquisition diagnostic — NO tuning, NO publish.
 * Replays search queries + candidate evaluation for failed SE→two-source events.
 *
 *   npx tsx scripts/v2-source-acquisition-diagnostic.ts
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { fetchRssItems } from "../src/lib/rss";
import { googleNewsSearchUrl } from "../src/lib/google-news";
import { fetchSourceHtml, extractSourceParagraphs } from "../src/lib/source-article";
import { unwrapGoogleNewsToPublisher } from "../src/lib/v2/google-news-resolve";
import { isCleanExtraction, stripScrapeChromeParagraphs } from "../src/lib/v2/chrome";
import {
  buildConfirmationQueries,
  buildEventSearchQueries,
} from "../src/lib/v2/research";
import { assessSameEvent, buildEventSpine } from "../src/lib/v2/same-event";
import { classifySourceTier, hostFromUrl } from "../src/lib/v2/sources";
import { sourceFamily } from "../src/lib/v2/syndication";
import type { V2Cluster } from "../src/lib/v2/types";

function loadEnv() {
  for (const file of [".env.v2.tmp", ".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (!m || process.env[m[1].trim()]) continue;
      process.env[m[1].trim()] = m[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

type CandEval = {
  url: string;
  publisher: string;
  title: string;
  resolvedUrl: string;
  sameEvent: "YES" | "NO" | "N/A";
  sameEventConfidence?: number;
  independent: "YES" | "NO";
  reputable: "YES" | "NO";
  extraction: "YES" | "NO" | "N/A";
  rejectionReason: string;
  evidence?: string[];
  conflicts?: string[];
};

type QueryTrace = {
  kind: "primary" | "confirmation";
  query: string;
  candidates: CandEval[];
};

type EventReport = {
  title: string;
  dropReason?: string;
  eventSpine: unknown;
  seedSource: string;
  seedPublisher: string;
  seedFamily: string;
  queries: QueryTrace[];
  humanObviousSecondSource: "YES" | "NO" | "UNCLEAR";
  humanObviousNote: string;
  classification:
    | "SEARCH_QUERY_FAILURE"
    | "CANDIDATE_SELECTION_FAILURE"
    | "EXTRACTION_FAILURE"
    | "FACT_SUPPORT_FAILURE"
    | "LEGITIMATE_NO_SECOND_SOURCE";
  classificationNote: string;
};

async function resolveUrl(url: string) {
  if (/news\.google\./i.test(url)) {
    const u = await unwrapGoogleNewsToPublisher(url);
    return u && !/news\.google\./i.test(u) ? u : "";
  }
  return url;
}

async function tryExtract(url: string) {
  try {
    const resolved = await resolveUrl(url);
    if (!resolved) return { ok: false as const, resolved: "", paras: [] as string[], reason: "unwrap_failed" };
    const html = await fetchSourceHtml(resolved);
    if (!html) return { ok: false as const, resolved, paras: [], reason: "html_empty" };
    const raw = extractSourceParagraphs(html).filter((p) => p.length >= 50).slice(0, 20);
    const { clean } = stripScrapeChromeParagraphs(raw);
    const check = isCleanExtraction(clean);
    if (!check.ok) return { ok: false as const, resolved, paras: [], reason: "chrome_or_thin" };
    return { ok: true as const, resolved, paras: check.clean, reason: "ok" };
  } catch (e) {
    return {
      ok: false as const,
      resolved: "",
      paras: [] as string[],
      reason: e instanceof Error ? e.message.slice(0, 80) : "extract_error",
    };
  }
}

async function searchTop(query: string, gl: string, limit = 5) {
  const url = googleNewsSearchUrl(query, gl, "7d");
  try {
    const items = await fetchRssItems(url, "Google News");
    return items.slice(0, limit).map((it) => ({
      url: it.url,
      title: it.title || "",
      name: it.sourceName || "search",
      description: it.description || "",
    }));
  } catch {
    return [];
  }
}

function glFor(country?: string) {
  if (country === "UK") return "GB";
  if (country === "CA") return "CA";
  if (country === "AU") return "AU";
  return "US";
}

function loadFailedClusters(): V2Cluster[] {
  const root = join(process.cwd(), "growth/v2/dry-run");
  const out: V2Cluster[] = [];
  for (const dir of ["hold", "clusters"]) {
    const d = join(root, dir);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d)) {
      if (!f.endsWith(".json") || f.startsWith("draft_")) continue;
      const c = JSON.parse(readFileSync(join(d, f), "utf8")) as V2Cluster & {
        sameEventPairs?: { ok?: boolean; pairKind?: string }[];
        dropReason?: string;
      };
      const pairs = c.sameEventPairs || [];
      const se = pairs.filter((x) => x.ok).length;
      const va = pairs.filter((x) => x.pairKind === "vs_anchor" && x.ok).length;
      if (se >= 1 && va === 0) out.push(c);
    }
  }
  return out.slice(0, 10);
}

async function evaluateCandidate(input: {
  cand: { url: string; title: string; name: string; description?: string };
  seedUrl: string;
  seedFamily: string;
  anchorSpine: ReturnType<typeof buildEventSpine>;
  anchorText: string;
  categoryHint?: string;
}): Promise<CandEval> {
  const { cand, seedUrl, seedFamily, anchorSpine, anchorText, categoryHint } = input;
  const fam = sourceFamily(cand.url, cand.name);
  const independent = fam !== seedFamily && fam !== "google_news_unknown" ? "YES" : "NO";
  const tier = classifySourceTier(cand.url, cand.name);
  const reputable = tier === "A" || tier === "B" || tier === "C" ? "YES" : "NO";

  // Same-event on title+description first (cheap)
  const titleSpine = buildEventSpine({
    title: cand.title,
    text: cand.description || "",
    categoryHint,
  });
  const titlePair = assessSameEvent({
    spineA: anchorSpine,
    spineB: titleSpine,
    textA: anchorText,
    textB: `${cand.title}\n${cand.description || ""}`,
  });

  const sameUrl =
    cand.url === seedUrl ||
    (await resolveUrl(cand.url)) === (await resolveUrl(seedUrl));

  if (sameUrl) {
    return {
      url: cand.url,
      publisher: cand.name,
      title: cand.title,
      resolvedUrl: "",
      sameEvent: "YES",
      sameEventConfidence: 1,
      independent: "NO",
      reputable,
      extraction: "N/A",
      rejectionReason: "same_as_seed_url",
    };
  }

  if (independent === "NO" && fam === seedFamily) {
    return {
      url: cand.url,
      publisher: cand.name,
      title: cand.title,
      resolvedUrl: "",
      sameEvent: titlePair.ok ? "YES" : "NO",
      sameEventConfidence: titlePair.same_event_confidence,
      independent: "NO",
      reputable,
      extraction: "N/A",
      rejectionReason: `syndicated_family:${fam}`,
      evidence: titlePair.same_event_evidence,
      conflicts: titlePair.same_event_conflicts,
    };
  }

  if (reputable === "NO") {
    return {
      url: cand.url,
      publisher: cand.name,
      title: cand.title,
      resolvedUrl: "",
      sameEvent: titlePair.ok ? "YES" : "NO",
      sameEventConfidence: titlePair.same_event_confidence,
      independent,
      reputable: "NO",
      extraction: "N/A",
      rejectionReason: `tier_low:${tier}`,
      evidence: titlePair.same_event_evidence,
    };
  }

  const extracted = await tryExtract(cand.url);
  if (!extracted.ok) {
    // Still report title-level same-event
    return {
      url: cand.url,
      publisher: cand.name,
      title: cand.title,
      resolvedUrl: extracted.resolved,
      sameEvent: titlePair.ok ? "YES" : "NO",
      sameEventConfidence: titlePair.same_event_confidence,
      independent,
      reputable,
      extraction: "NO",
      rejectionReason: `extraction:${extracted.reason}`,
      evidence: titlePair.same_event_evidence,
      conflicts: titlePair.same_event_conflicts,
    };
  }

  const pageSpine = buildEventSpine({
    title: cand.title,
    text: extracted.paras.join(" ").slice(0, 3500),
    categoryHint,
  });
  const pair = assessSameEvent({
    spineA: anchorSpine,
    spineB: pageSpine,
    textA: anchorText,
    textB: `${cand.title}\n${extracted.paras.join(" ").slice(0, 2500)}`,
  });

  if (!pair.ok) {
    return {
      url: cand.url,
      publisher: cand.name || hostFromUrl(extracted.resolved),
      title: cand.title,
      resolvedUrl: extracted.resolved,
      sameEvent: "NO",
      sameEventConfidence: pair.same_event_confidence,
      independent,
      reputable,
      extraction: "YES",
      rejectionReason: `same_event:${pair.reason}`,
      evidence: pair.same_event_evidence,
      conflicts: pair.same_event_conflicts,
    };
  }

  return {
    url: cand.url,
    publisher: cand.name || hostFromUrl(extracted.resolved),
    title: cand.title,
    resolvedUrl: extracted.resolved,
    sameEvent: "YES",
    sameEventConfidence: pair.same_event_confidence,
    independent,
    reputable,
    extraction: "YES",
    rejectionReason: "WOULD_ACCEPT",
    evidence: pair.same_event_evidence,
  };
}

function classifyEvent(report: EventReport): void {
  const all = report.queries.flatMap((q) => q.candidates);
  const wouldAccept = all.filter(
    (c) =>
      c.sameEvent === "YES" &&
      c.independent === "YES" &&
      c.reputable === "YES" &&
      c.extraction === "YES" &&
      c.rejectionReason === "WOULD_ACCEPT",
  );
  const sameEventIndepReputableButExtractFail = all.filter(
    (c) =>
      c.sameEvent === "YES" &&
      c.independent === "YES" &&
      c.reputable === "YES" &&
      c.extraction === "NO",
  );
  const sameEventIndepReputableTitleOnly = all.filter(
    (c) =>
      c.sameEvent === "YES" &&
      c.independent === "YES" &&
      c.reputable === "YES" &&
      c.extraction !== "YES" &&
      c.rejectionReason.startsWith("extraction:"),
  );
  const sameEventIndepButRejected = all.filter(
    (c) =>
      c.sameEvent === "YES" &&
      c.independent === "YES" &&
      c.reputable === "YES" &&
      c.rejectionReason !== "WOULD_ACCEPT" &&
      !c.rejectionReason.startsWith("extraction:"),
  );

  // Human-obvious: title clearly same event + different reputable publisher in results
  const humanish = all.filter((c) => {
    if (c.independent !== "YES" || c.reputable !== "YES") return false;
    if (c.sameEvent === "YES") return true;
    // Title strongly overlaps seed topic tokens
    return false;
  });

  if (wouldAccept.length) {
    report.humanObviousSecondSource = "YES";
    report.humanObviousNote = `Pipeline would accept ${wouldAccept.length} candidate(s) on replay — e.g. ${wouldAccept[0].publisher}: ${wouldAccept[0].title.slice(0, 80)}`;
    report.classification = "CANDIDATE_SELECTION_FAILURE";
    report.classificationNote =
      "Valid independent extractable same-event candidate appeared in search results but original run did not merge it (ordering/budget/early-exit/family skip).";
    return;
  }

  if (sameEventIndepReputableButExtractFail.length || sameEventIndepReputableTitleOnly.length) {
    const hit = sameEventIndepReputableButExtractFail[0] || sameEventIndepReputableTitleOnly[0];
    report.humanObviousSecondSource = "YES";
    report.humanObviousNote = `Same-event independent reputable result found but extraction failed: ${hit.publisher} — ${hit.title.slice(0, 70)} (${hit.rejectionReason})`;
    report.classification = "EXTRACTION_FAILURE";
    report.classificationNote = hit.rejectionReason;
    return;
  }

  if (humanish.length && report.humanObviousSecondSource !== "YES") {
    // same-event YES at title level counted above; if only NO same-event but titles look related, leave UNCLEAR
  }

  // If any independent reputable result has sameEvent YES at title level but we already handled extract fail
  const titleYes = all.filter(
    (c) => c.sameEvent === "YES" && c.independent === "YES" && c.reputable === "YES",
  );
  if (titleYes.length && !wouldAccept.length) {
    report.humanObviousSecondSource = "YES";
    report.humanObviousNote = titleYes.map((c) => `${c.publisher}: ${c.title.slice(0, 50)}`).join(" | ");
    if (titleYes.every((c) => c.extraction === "NO")) {
      report.classification = "EXTRACTION_FAILURE";
      report.classificationNote = "Title-level same-event independents all failed extraction";
    } else {
      report.classification = "CANDIDATE_SELECTION_FAILURE";
      report.classificationNote = "Same-event independents present but not accepted on replay path";
    }
    return;
  }

  // Search returned only seed family / off-topic
  const anyIndepReputable = all.filter((c) => c.independent === "YES" && c.reputable === "YES");
  if (!anyIndepReputable.length) {
    report.humanObviousSecondSource = "NO";
    report.humanObviousNote = "No independent reputable publishers in top search hits";
    report.classification = "SEARCH_QUERY_FAILURE";
    report.classificationNote = "Queries did not surface independent reputable outlets";
    return;
  }

  const anyClose = anyIndepReputable.filter(
    (c) => (c.sameEventConfidence || 0) >= 0.45 || c.sameEvent === "YES",
  );
  if (!anyClose.length) {
    report.humanObviousSecondSource = "NO";
    report.humanObviousNote =
      "Independent reputable hits exist but none match the event spine (off-topic results)";
    report.classification = "SEARCH_QUERY_FAILURE";
    report.classificationNote =
      "Queries retrieved related-topic articles, not confirmation of this event";
    return;
  }

  // borderline same-event rejects
  if (sameEventIndepButRejected.length || anyClose.length) {
    const best = [...anyClose].sort(
      (a, b) => (b.sameEventConfidence || 0) - (a.sameEventConfidence || 0),
    )[0];
    if ((best.sameEventConfidence || 0) >= 0.55 && best.sameEvent === "NO") {
      report.humanObviousSecondSource = "UNCLEAR";
      report.humanObviousNote = `Near-miss: ${best.publisher} conf=${best.sameEventConfidence} — ${best.title.slice(0, 70)}`;
      report.classification = "CANDIDATE_SELECTION_FAILURE";
      report.classificationNote = `High-confidence near-miss rejected by same-event: ${best.rejectionReason}`;
      return;
    }
  }

  report.humanObviousSecondSource = "NO";
  report.humanObviousNote = "No human-obvious independent confirmation in top results";
  report.classification = "LEGITIMATE_NO_SECOND_SOURCE";
  report.classificationNote = "Top results lack a clear second independent confirmation of this event";
}

async function diagnoseCluster(cluster: V2Cluster & { dropReason?: string }): Promise<EventReport> {
  const seed = cluster.sources[0];
  const seedUrl = seed?.url || "";
  const seedPublisher = seed?.name || hostFromUrl(seedUrl);
  const seedFamily = sourceFamily(seedUrl, seedPublisher);
  const spine = buildEventSpine({
    title: cluster.title,
    text: cluster.sources.map((s) => `${s.title || ""} ${s.description || ""}`).join(" ").slice(0, 2500),
    categoryHint: cluster.categoryHint,
  });
  const anchorText = `${cluster.title}\n${spine.signature}`;

  const primaryQs = buildEventSearchQueries(cluster).slice(0, 4);
  const confirmQs = buildConfirmationQueries(cluster, spine);
  const gl = glFor(cluster.primaryCountry);

  const queries: QueryTrace[] = [];

  for (const q of primaryQs) {
    const hits = await searchTop(q, gl, 5);
    const cands: CandEval[] = [];
    for (const h of hits) {
      cands.push(
        await evaluateCandidate({
          cand: h,
          seedUrl,
          seedFamily,
          anchorSpine: spine,
          anchorText,
          categoryHint: cluster.categoryHint,
        }),
      );
    }
    queries.push({ kind: "primary", query: q, candidates: cands });
  }

  for (const q of confirmQs) {
    const hits = await searchTop(q, gl, 5);
    const cands: CandEval[] = [];
    for (const h of hits) {
      cands.push(
        await evaluateCandidate({
          cand: h,
          seedUrl,
          seedFamily,
          anchorSpine: spine,
          anchorText,
          categoryHint: cluster.categoryHint,
        }),
      );
    }
    queries.push({ kind: "confirmation", query: q, candidates: cands });
  }

  const report: EventReport = {
    title: cluster.title,
    dropReason: cluster.dropReason,
    eventSpine: spine,
    seedSource: seedUrl,
    seedPublisher,
    seedFamily,
    queries,
    humanObviousSecondSource: "UNCLEAR",
    humanObviousNote: "",
    classification: "LEGITIMATE_NO_SECOND_SOURCE",
    classificationNote: "",
  };
  classifyEvent(report);
  return report;
}

function formatReport(reports: EventReport[]) {
  const lines: string[] = [];
  lines.push("# Source acquisition diagnostic");
  lines.push("");
  lines.push("**Scope:** 10 failed same-event→two-source events from latest dry-run hold set.");
  lines.push("**No gates tuned. Nothing published.**");
  lines.push("");

  const counts: Record<string, number> = {};
  let humanYes = 0;
  for (const r of reports) {
    counts[r.classification] = (counts[r.classification] || 0) + 1;
    if (r.humanObviousSecondSource === "YES") humanYes += 1;
  }

  lines.push("## Breakdown");
  lines.push("");
  for (const k of [
    "SEARCH_QUERY_FAILURE",
    "CANDIDATE_SELECTION_FAILURE",
    "EXTRACTION_FAILURE",
    "FACT_SUPPORT_FAILURE",
    "LEGITIMATE_NO_SECOND_SOURCE",
  ]) {
    lines.push(`- **${k}:** ${counts[k] || 0}`);
  }
  lines.push("");
  lines.push(`**Human-obvious valid second source available:** ${humanYes} / ${reports.length}`);
  lines.push("");
  lines.push("---");
  lines.push("");

  for (let i = 0; i < reports.length; i++) {
    const r = reports[i];
    lines.push(`## Event ${i + 1}: ${r.title}`);
    lines.push("");
    lines.push(`**Drop reason (pipeline):** ${r.dropReason || "n/a"}`);
    lines.push(`**Seed publisher:** ${r.seedPublisher} (family: ${r.seedFamily})`);
    lines.push(`**Seed source:** ${r.seedSource}`);
    lines.push("");
    lines.push("**Event spine:**");
    lines.push("```json");
    lines.push(JSON.stringify(r.eventSpine, null, 2));
    lines.push("```");
    lines.push("");

    let qn = 0;
    for (const q of r.queries) {
      qn += 1;
      lines.push(`### ${q.kind === "confirmation" ? "CONFIRMATION" : "SEARCH"} QUERY ${qn}`);
      lines.push(`Exact query: \`${q.query}\``);
      lines.push("");
      if (!q.candidates.length) {
        lines.push("_No candidates returned._");
        lines.push("");
        continue;
      }
      q.candidates.forEach((c, idx) => {
        lines.push(`#### Candidate ${idx + 1}`);
        lines.push(`- Title: ${c.title}`);
        lines.push(`- URL: ${c.url}`);
        if (c.resolvedUrl) lines.push(`- Resolved: ${c.resolvedUrl}`);
        lines.push(`- Publisher: ${c.publisher}`);
        lines.push(`- Same event? **${c.sameEvent}**${c.sameEventConfidence != null ? ` (conf=${c.sameEventConfidence})` : ""}`);
        lines.push(`- Independent? **${c.independent}**`);
        lines.push(`- Reputable enough? **${c.reputable}**`);
        lines.push(`- Extraction successful? **${c.extraction}**`);
        lines.push(`- Rejection reason: \`${c.rejectionReason}\``);
        if (c.evidence?.length) lines.push(`- Evidence: ${c.evidence.join("; ")}`);
        if (c.conflicts?.length) lines.push(`- Conflicts: ${c.conflicts.join("; ")}`);
        lines.push("");
      });
    }

    lines.push(`**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **${r.humanObviousSecondSource}**`);
    lines.push(`- Note: ${r.humanObviousNote}`);
    lines.push(`- **Classification: ${r.classification}**`);
    lines.push(`- ${r.classificationNote}`);
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  lines.push("## Search query construction audit");
  lines.push("");
  lines.push("Current `buildEventSearchQueries` builds from:");
  lines.push("1. Title-case entity spans + cluster.entities (often headline fragments)");
  lines.push("2. Year token (default 2026)");
  lines.push("3. Desk-specific site: filters (gov/sports/wires)");
  lines.push("4. Confirmation queries: quoted entities + keywords + wire site: OR list");
  lines.push("");
  lines.push("**Observed failure modes in this sample:**");
  lines.push("- Queries often echo 1–2 proper nouns from the headline without action/date/result.");
  lines.push("- Wire `site:` OR-lists frequently return empty or seed-family syndications.");
  lines.push("- Soft features / rankings / previews (airline rankings, CL table, film-fest initiatives) have weak event spines → search drifts to adjacent coverage.");
  lines.push("- Extraction frequently fails on Google News wrappers even when titles look on-event.");
  lines.push("");
  lines.push("**Not tuned in this pass** — diagnosis only.");
  lines.push("");

  return lines.join("\n");
}

async function main() {
  loadEnv();
  delete process.env.VERCEL;
  process.env.V2_DRY_RUN = "true";
  process.env.V2_AUTO_PUBLISH = "false";

  const clusters = loadFailedClusters();
  console.log(`[diag] tracing ${clusters.length} failed events`);
  const reports: EventReport[] = [];
  for (const c of clusters) {
    console.log(`[diag] → ${(c.title || "").slice(0, 70)}`);
    const r = await diagnoseCluster(c as V2Cluster & { dropReason?: string });
    reports.push(r);
    console.log(`     class=${r.classification} human2nd=${r.humanObviousSecondSource}`);
  }

  const md = formatReport(reports);
  const outDir = join(process.cwd(), "growth/v2");
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "SOURCE-ACQUISITION-DIAGNOSTIC.md");
  writeFileSync(outPath, md);
  writeFileSync(join(outDir, "SOURCE-ACQUISITION-DIAGNOSTIC.json"), JSON.stringify(reports, null, 2));
  console.log("[diag] wrote", outPath);

  const counts: Record<string, number> = {};
  let humanYes = 0;
  for (const r of reports) {
    counts[r.classification] = (counts[r.classification] || 0) + 1;
    if (r.humanObviousSecondSource === "YES") humanYes += 1;
  }
  console.log("\nBREAKDOWN", counts);
  console.log(`HUMAN_OBVIOUS_SECOND_SOURCE: ${humanYes}/${reports.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
