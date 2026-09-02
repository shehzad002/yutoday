import { existsSync, readFileSync } from "fs";
import { ingestNews } from "../src/lib/ingest";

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

async function tick() {
  const result = await ingestNews({ limitPerCategory: 4 });
  console.log(JSON.stringify(result));
}

async function main() {
  loadEnv();
  const minutes = Math.max(5, Number(process.env.INGEST_INTERVAL_MINUTES || 5));
  await tick();
  setInterval(() => {
    void tick();
  }, minutes * 60_000);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
