import { existsSync, readFileSync } from "fs";

function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!match || process.env[match[1]]) continue;
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

async function main() {
  loadEnv();
  // Must be set before importing store so LIVE_ARTICLES points at /tmp.
  process.env.VERCEL = "1";
  const { listArticles, rebuildArticleCatalog } = await import("../src/lib/store");
  console.log("Rebuilding article catalog from Blob...");
  await rebuildArticleCatalog();
  console.log(`Catalog ready with ${listArticles().length} stories`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
