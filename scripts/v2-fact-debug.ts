import { readFileSync, existsSync } from "fs";
import { researchCluster } from "../src/lib/v2/research";
import { buildEventObject } from "../src/lib/v2/event";
import { buildAtomicFacts } from "../src/lib/v2/facts";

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
  const id = process.argv[2] || "c_00bd9d7a07bebe73";
  const c = JSON.parse(readFileSync(`growth/v2/dry-run/hold/${id}.json`, "utf8"));
  const research = await researchCluster(c);
  console.log("research ok", research.ok, "sources", research.sourcesUsed.map((s) => s.url));
  console.log(
    "paras",
    research.cleanBySource.map((s) => ({
      url: s.url.slice(-60),
      n: s.paras.length,
      sample: (s.paras[0] || "").slice(0, 140),
    })),
  );
  const facts = buildAtomicFacts({ cleanBySource: research.cleanBySource });
  console.log("facts", facts.length, "multi", facts.filter((f) => f.sourceIds.length >= 2).length);
  for (const f of facts.slice(0, 20)) {
    console.log("-", f.role, `src=${f.sourceIds.length}`, f.claim.slice(0, 150));
  }
  const event = buildEventObject({
    clusterId: c.clusterId,
    title: c.title,
    country: String(c.primaryCountry),
    countryConfidence: c.countryConfidence || "medium",
    countryReason: c.countryReason || "",
    topic: c.categoryHint,
    sourcesUsed: research.sourcesUsed,
    cleanSnippetsBySource: research.cleanBySource,
    claims: research.claims,
  });
  console.log("dominance", event.factDominance?.action, event.factDominance?.reason);
  console.log("support", event.factSupport);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
