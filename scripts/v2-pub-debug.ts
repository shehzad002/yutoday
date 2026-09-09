import { readFileSync, existsSync } from "fs";
import { discoverPublisherRss } from "../src/lib/publisher-rss";
import { discoverV2Stories } from "../src/lib/v2/discover";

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
  const pub = await discoverPublisherRss();
  console.log({
    items: pub.items.length,
    real: pub.items.filter((i) => !/news\.google/.test(i.url || "")).length,
    errors: pub.errors.slice(0, 8),
    feeds: pub.feeds.length,
  });
  const d = await discoverV2Stories();
  console.log("notes", d.stats.notes);
  console.log("discover real", d.items.filter((i) => !/news\.google/.test(i.url || "")).length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
