/**
 * Populate the LLM extraction cache for a regression suite.
 *
 * Extraction is synchronous everywhere it is used, so network work has to happen
 * before a suite runs. This runs the suite with recording enabled, collects
 * every article text that missed the cache, fetches those extractions, and
 * repeats until nothing is missing. Afterwards the suite replays offline and
 * deterministically from the cached files.
 *
 * Run: npx tsx scripts/v2-llm-record.ts scripts/v2-fact-equivalence-tests.ts [...]
 */
process.loadEnvFile(".env.v2.tmp");

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { primeLlmExtraction } from "../src/lib/v2/llm-extract";

const PENDING = "/tmp/v2-llm-pending.json";

async function main() {
  const suites = process.argv.slice(2);
  if (!suites.length) {
    console.error("usage: v2-llm-record.ts <suite.ts> [suite.ts ...]");
    process.exit(1);
  }

  for (const suite of suites) {
    for (let round = 1; round <= 6; round += 1) {
      rmSync(PENDING, { force: true });
      const run = spawnSync("npx", ["tsx", suite], {
        env: {
          ...process.env,
          V2_LLM_RECORD: "1",
          V2_LLM_PENDING_FILE: PENDING,
        },
        stdio: "ignore",
      });
      const texts: string[] = existsSync(PENDING)
        ? (JSON.parse(readFileSync(PENDING, "utf8")) as string[])
        : [];
      // A suite that aborts on a failed assertion never reaches its later
      // fixtures, so an empty pending list only means "complete" when the run
      // itself got to the end.
      if (!texts.length) {
        console.log(
          `${suite}: ${run.status === 0 ? "cache complete" : "no further misses (suite still failing)"} (${round - 1} fetch round(s))`,
        );
        break;
      }
      const stats = await primeLlmExtraction(texts);
      console.log(`${suite}: round ${round} ${JSON.stringify(stats)}`);
      if (stats.fetched === 0) {
        console.log(`${suite}: no progress — ${texts.length} text(s) unresolved`);
        break;
      }
    }
  }
  rmSync(PENDING, { force: true });
}

main();
