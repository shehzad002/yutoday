/**
 * Re-write regression: 9 genuine SOURCE_DERIVATIVE drafts from post-research diagnosis.
 * Re-researches each cluster, runs new writer, validates originality.
 *
 * Usage: npx tsx scripts/v2-writer-regression.ts
 * Optional: --ids=c_xxx,c_yyy  --limit=9
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { researchCluster } from "../src/lib/v2/research";
import { writeV2Draft } from "../src/lib/v2/write";
import { validateV2Draft } from "../src/lib/v2/validate";
import type { V2Cluster } from "../src/lib/v2/types";
import { WRITER_INPUT_SCHEMA_DOC } from "../src/lib/v2/writer-input";

const DERIVATIVE_IDS = [
  "c_0e34c20daf456854", // Hurricane Lowell
  "c_1285112cfea7629d", // Harry security
  "c_28fa47fb1f8b3134", // Israel/Lebanon
  "c_31143722240e3d65", // Warriors Eden Park
  "c_52866d73ef5ef5ec", // AfD Saxony-Anhalt
  "c_5c876cd525c48974", // Greenland oil
  "c_d4fb6b105e40e98b", // Joey Barton
  "c_f5ae5cf059791276", // UK settlements ban
  "c_fefeaa68c9ef9351", // Iran Hormuz
];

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

function loadCluster(id: string): V2Cluster | null {
  for (const base of ["growth/v2/dry-run/hold", "growth/v2/dry-run/clusters", "growth/v2/dry-run/ready"]) {
    const p = join(process.cwd(), base, `${id}.json`);
    if (existsSync(p)) return JSON.parse(readFileSync(p, "utf8")) as V2Cluster;
  }
  return null;
}

async function main() {
  loadEnvFiles();
  process.env.V2_DRY_RUN = "true";
  process.env.V2_AUTO_PUBLISH = "false";

  const idArg = process.argv.find((a) => a.startsWith("--ids="));
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  let ids = idArg ? idArg.split("=")[1].split(",").map((s) => s.trim()) : DERIVATIVE_IDS;
  if (limitArg) ids = ids.slice(0, Number(limitArg.split("=")[1]));

  const outDir = join(process.cwd(), "growth/v2/writer-regression");
  mkdirSync(outDir, { recursive: true });

  const rows: Record<string, unknown>[] = [];
  let originalityPass = 0;
  let drafted = 0;
  let researchMore = 0;

  for (const id of ids) {
    const cluster = loadCluster(id);
    if (!cluster) {
      rows.push({ id, status: "missing_cluster" });
      continue;
    }
    console.log("\n===", id, cluster.title.slice(0, 70));
    const research = await researchCluster(cluster);
    if (!research.ok || research.cleanBySource.length < 2) {
      console.log(" research fail", research.failure || research.dropReason);
      rows.push({
        id,
        title: cluster.title,
        status: "research_fail",
        failure: research.failure || research.dropReason,
      });
      continue;
    }

    const written = await writeV2Draft(cluster, research);
    if (!written.draft) {
      console.log(" write skip", written.failure);
      if (written.failure?.startsWith("RESEARCH_MORE")) researchMore += 1;
      rows.push({
        id,
        title: cluster.title,
        status: "no_draft",
        failure: written.failure,
        writerMeta: written.writerMeta,
        multiCore: written.event?.factSupport?.multiSupportedCoreFacts,
        dominance: written.event?.factSupport?.dominantSourceRatio,
      });
      continue;
    }
    drafted += 1;

    const sourceTexts = research.cleanBySource.map((s) => ({
      url: s.url,
      title: s.title || cluster.title,
      text: s.paras.join("\n"),
    }));
    const validated = validateV2Draft(written.draft, cluster, [], sourceTexts);
    const origPass =
      !validated.failures.some((f) => f.includes("SOURCE_DERIVATIVE") || f.includes("TITLE_DERIVATIVE"));
    if (origPass) originalityPass += 1;

    console.log(
      " draft ok=",
      validated.ok,
      "q=",
      validated.draft.qualityScore,
      "origPass=",
      origPass,
      "failures=",
      validated.failures.slice(0, 4).join("|"),
    );

    writeFileSync(
      join(outDir, `draft_${id}.json`),
      JSON.stringify(validated.draft, null, 2),
    );

    rows.push({
      id,
      title: validated.draft.title,
      status: validated.ok ? "READY" : validated.draft.status,
      originalityPass: origPass,
      quality: validated.draft.qualityScore,
      expressionOverlap: validated.draft.expressionOverlap,
      longestExpressionNgram: validated.draft.originality?.longestExpressionNgram,
      structureSimilarity: validated.draft.originality?.structureSimilarity,
      failures: validated.failures,
      writerMeta: written.writerMeta,
      multiCore: written.event?.factSupport?.multiSupportedCoreFacts,
      dominance: written.event?.factSupport?.dominantSourceRatio,
    });
  }

  const report = {
    generatedAt: new Date().toISOString(),
    schema: WRITER_INPUT_SCHEMA_DOC,
    counts: {
      attempted: ids.length,
      drafted,
      originalityPass,
      originalityPassRate: drafted ? originalityPass / drafted : 0,
      researchMore,
    },
    rows,
    note: "Goal is NOT that all 9 pass. Dominant single-source packets should HOLD. Target material reduction in expression lifts.",
  };

  writeFileSync(join(outDir, "REPORT.json"), JSON.stringify(report, null, 2));
  writeFileSync(
    join(process.cwd(), "growth/v2/WRITER-ANTI-DERIVATION.md"),
    `# Writer anti-derivation — regression

Generated: ${report.generatedAt}

## Sanitized writer-input schema

\`\`\`
${WRITER_INPUT_SCHEMA_DOC}
\`\`\`

## Regression (9 genuine derivatives)

| Metric | Value |
|---|---|
| Attempted | ${report.counts.attempted} |
| Drafted | ${report.counts.drafted} |
| Originality PASS | ${report.counts.originalityPass} |
| Pass rate (of drafts) | ${(report.counts.originalityPassRate * 100).toFixed(0)}% |
| RESEARCH_MORE (no draft) | ${report.counts.researchMore} |

### Rows

${rows
  .map(
    (r) =>
      `- **${(r as { id: string }).id}**: ${(r as { status: string }).status} — origPass=${(r as { originalityPass?: boolean }).originalityPass ?? "n/a"} q=${(r as { quality?: number }).quality ?? "—"} — ${((r as { failures?: string[] }).failures || [(r as { failure?: string }).failure || ""]).join("; ").slice(0, 120)}`,
  )
  .join("\n")}

Safety: AUTO_PUBLISH=false, 0 publications, keepers untouched.
`,
  );

  console.log("\nSUMMARY", report.counts);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
