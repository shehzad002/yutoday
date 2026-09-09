import { readFileSync, existsSync, readdirSync } from "fs";
import { join } from "path";
import { researchCluster } from "../src/lib/v2/research";

function loadEnv() {
  for (const file of [".env.v2.tmp", ".env.local"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (!m || process.env[m[1].trim()]) continue;
      process.env[m[1].trim()] = m[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

async function main() {
  loadEnv();
  const dir = join(process.cwd(), "growth/v2/dry-run/hold");
  const files = readdirSync(dir)
    .filter((f) => f.startsWith("c_") && f.endsWith(".json"))
    .slice(0, 3);
  for (const f of files) {
    const c = JSON.parse(readFileSync(join(dir, f), "utf8"));
    console.log("\n===", c.title?.slice(0, 80));
    console.log("cluster sources", c.sources?.map((s: { url: string; tier: string }) => `${s.tier}:${s.url.slice(0, 50)}`));
    const r = await researchCluster(c);
    console.log({
      ok: r.ok,
      failure: r.failure,
      used: r.sourcesUsed.length,
      queries: r.searchQueries.slice(0, 3),
      meta: r.sourceMeta.slice(0, 4).map((m) => ({
        origin: m.sourceOrigin,
        type: m.sourceType,
        paywall: m.paywall,
        url: m.url.slice(0, 60),
      })),
      chrome: r.chromeHits?.slice(0, 2),
    });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
