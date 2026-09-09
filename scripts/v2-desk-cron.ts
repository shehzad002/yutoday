/**
 * Production V2 desk — runs on Vultr on a timer.
 * Discovers, researches, writes, and mirrors READY drafts to Blob for /admin/review on Vercel.
 * Nothing publishes without human approval there.
 */
import { existsSync, readFileSync } from "fs";
import { runV2Pipeline } from "../src/lib/v2/pipeline";
import { listReadyDraftsSync } from "../src/lib/v2/store";

function loadEnvFiles() {
  for (const file of ["/opt/yutoday/desk.env", ".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (!match || process.env[match[1].trim()]) continue;
      process.env[match[1].trim()] = match[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

async function main() {
  loadEnvFiles();

  process.env.V2_DRY_RUN = "false";
  process.env.V2_AUTO_PUBLISH = "true";
  process.env.V2_REQUIRE_APPROVAL = "true";
  process.env.V2_FULL_PUBLISHER_FEEDS = "true";

  const maxDiscover = Number(process.env.V2_CRON_MAX_DISCOVER || 800);
  const maxResearch = Number(process.env.V2_CRON_MAX_RESEARCH || 15);

  console.log("[v2-desk] start", { maxDiscover, maxResearch });

  const stats = await runV2Pipeline({ maxDiscover, maxResearch });

  const ready = listReadyDraftsSync();
  console.log("[v2-desk] done", {
    ready: stats.ready,
    researched: stats.researched,
    queuedTotal: ready.length,
    published: stats.published,
  });
  console.log("[v2-desk] stats", JSON.stringify(stats, null, 2));

  process.exit(0);
}

main().catch((error) => {
  console.error("[v2-desk] failed", error);
  process.exit(1);
});
