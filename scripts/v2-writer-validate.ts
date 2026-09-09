/**
 * Small writer validation (~10 drafts) from existing two-source-capable clusters.
 * Does NOT run 1600 discovery. Measures originality PASS rate with new writer.
 *
 * Usage: npx tsx scripts/v2-writer-validate.ts --limit=10
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { researchCluster } from "../src/lib/v2/research";
import { writeV2Draft, improveQualityNearMiss } from "../src/lib/v2/write";
import { validateV2Draft } from "../src/lib/v2/validate";
import { sanitizeAtomicFactsForWriter, WRITER_INPUT_SCHEMA_DOC } from "../src/lib/v2/writer-input";
import type { V2Cluster } from "../src/lib/v2/types";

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

function loadPriorTwoSourceClusters(limit: number): V2Cluster[] {
  const dirs = [
    join(process.cwd(), "growth/v2/dry-run/hold"),
    join(process.cwd(), "growth/v2/dry-run/ready"),
    join(process.cwd(), "growth/v2/dry-run/clusters"),
  ];
  const out: V2Cluster[] = [];
  const seen = new Set<string>();
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (!f.startsWith("c_") || !f.endsWith(".json") || f.startsWith("draft_")) continue;
      const c = JSON.parse(readFileSync(join(dir, f), "utf8")) as V2Cluster;
      if (seen.has(c.clusterId)) continue;
      if ((c.sources?.length || 0) < 2) continue;
      seen.add(c.clusterId);
      out.push(c);
      if (out.length >= limit * 3) return out;
    }
  }
  return out;
}

async function main() {
  loadEnvFiles();
  process.env.V2_DRY_RUN = "true";
  process.env.V2_AUTO_PUBLISH = "false";

  const limit = Number(process.argv.find((a) => a.startsWith("--limit="))?.split("=")[1] || 10);
  const candidates = loadPriorTwoSourceClusters(limit);
  const outDir = join(process.cwd(), "growth/v2/writer-validation");
  mkdirSync(outDir, { recursive: true });

  const rows: Record<string, unknown>[] = [];
  let drafts = 0;
  let originalityPass = 0;
  let qualityPass = 0;
  let titleFactPass = 0;
  let readyEq = 0;
  let researchOk = 0;

  for (const cluster of candidates) {
    if (drafts >= limit) break;
    console.log("\n===", cluster.clusterId, cluster.title.slice(0, 60));
    const research = await researchCluster(cluster);
    if (!research.ok || research.cleanBySource.length < 2) {
      rows.push({ id: cluster.clusterId, status: "research_fail", failure: research.failure });
      continue;
    }
    researchOk += 1;

    const written = await writeV2Draft(cluster, research);
    if (!written.draft) {
      rows.push({
        id: cluster.clusterId,
        status: "no_draft",
        failure: written.failure,
        multiCore: written.event?.factSupport?.multiSupportedCoreFacts,
      });
      continue;
    }

    const sourceTexts = research.cleanBySource.map((s) => ({
      url: s.url,
      title: s.title || cluster.title,
      text: s.paras.join("\n"),
    }));
    let validated = validateV2Draft(written.draft, cluster, [], sourceTexts);

    if (
      !validated.ok &&
      validated.failures.some((f) => f.startsWith("quality_below_threshold")) &&
      validated.draft.qualityScore >= 82 &&
      validated.draft.qualityScore <= 83
    ) {
      const usedText = `${validated.draft.lead}\n${validated.draft.sections.map((s) => s.body).join("\n")}`.toLowerCase();
      const unused = sanitizeAtomicFactsForWriter(validated.draft.event?.atomicFacts || [])
        .filter((f) => {
          const tokens = `${f.subject} ${f.object}`
            .toLowerCase()
            .split(/\s+/)
            .filter((t) => t.length > 3)
            .slice(0, 4);
          return tokens.length >= 2 && !tokens.every((t) => usedText.includes(t));
        })
        .slice(0, 5)
        .map((f) => `${f.subject} | ${f.predicate} | ${f.object}`);
      if (unused.length) {
        const improved = await improveQualityNearMiss({ draft: validated.draft, unusedFactLines: unused });
        if (improved) validated = validateV2Draft(improved, cluster, [], sourceTexts);
      }
    }

    drafts += 1;
    const origOk = !validated.failures.some(
      (f) => f.includes("SOURCE_DERIVATIVE") || f.includes("TITLE_DERIVATIVE") || f.includes("SOURCE_DEPENDENT"),
    );
    const qOk = validated.draft.qualityScore >= 85 && !validated.failures.some((f) => f.startsWith("quality_below"));
    const titleOk = !validated.failures.some((f) => f.includes("TITLE_FACT"));
    if (origOk) originalityPass += 1;
    if (qOk) qualityPass += 1;
    if (titleOk) titleFactPass += 1;
    if (validated.ok) readyEq += 1;

    writeFileSync(join(outDir, `draft_${cluster.clusterId}.json`), JSON.stringify(validated.draft, null, 2));
    rows.push({
      id: cluster.clusterId,
      title: validated.draft.title,
      status: validated.ok ? "READY" : validated.draft.status,
      originalityPass: origOk,
      qualityPass: qOk,
      titleFactPass: titleOk,
      quality: validated.draft.qualityScore,
      expressionOverlap: validated.draft.expressionOverlap,
      longestExpressionNgram: validated.draft.originality?.longestExpressionNgram,
      failures: validated.failures,
      writerMeta: written.writerMeta,
    });
    console.log(
      ` drafted q=${validated.draft.qualityScore} origPass=${origOk} ready=${validated.ok} failures=${validated.failures.slice(0, 3).join("|")}`,
    );
  }

  const origRate = drafts ? originalityPass / drafts : 0;
  const verdict =
    drafts >= 5 && origRate >= 0.7
      ? "WRITER_VALIDATION_PASS"
      : drafts < 5
        ? "WRITER_VALIDATION_INCONCLUSIVE_FEW_DRAFTS"
        : "WRITER_VALIDATION_FAIL_ORIG_LT_70";

  const report = {
    generatedAt: new Date().toISOString(),
    schema: WRITER_INPUT_SCHEMA_DOC,
    target: ">=70% originality PASS without weakening detector",
    verdict,
    counts: {
      candidatesTried: candidates.length,
      researchOk,
      drafts,
      originalityPass,
      originalityPassRate: origRate,
      qualityPass,
      titleFactPass,
      readyEquivalent: readyEq,
    },
    rows,
    safety: { autoPublish: false, publications: 0 },
  };

  writeFileSync(join(outDir, "REPORT.json"), JSON.stringify(report, null, 2));
  console.log("\nVERDICT", verdict, report.counts);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
