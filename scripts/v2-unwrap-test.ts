import { readFileSync, existsSync } from "fs";
import { unwrapGoogleNewsUrl } from "../src/lib/thumbnail";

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

async function gdeltUrl(title: string) {
  const words = title
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 8)
    .join(" ");
  const endpoint = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
  endpoint.searchParams.set("query", `${words} sourcelang:english`);
  endpoint.searchParams.set("mode", "ArtList");
  endpoint.searchParams.set("maxrecords", "5");
  endpoint.searchParams.set("timespan", "7d");
  endpoint.searchParams.set("format", "json");
  const response = await fetch(endpoint, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return { status: response.status, url: "" };
  const data = (await response.json()) as { articles?: { url?: string; title?: string }[] };
  return { status: response.status, articles: data.articles?.slice(0, 3) };
}

async function main() {
  loadEnv();
  const c = JSON.parse(readFileSync("growth/v2/dry-run/hold/c_01f646ddbbb95ac7.json", "utf8"));
  const url = c.sources[1].url;
  console.log("unwrap in", url.slice(0, 80));
  const out = await unwrapGoogleNewsUrl(url);
  console.log("unwrap out", out?.slice(0, 120), "same?", out === url);
  console.log("gdelt", await gdeltUrl(c.title));
}

main().catch(console.error);
