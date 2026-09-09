import { discoverGoogleNews } from "../src/lib/google-news";
async function main() {
  const r = await discoverGoogleNews({ categories: ["politics", "business"] });
  for (const i of r.items.slice(0, 10)) {
    let host = "";
    try { host = new URL(i.url).hostname; } catch { host = i.url; }
    console.log(JSON.stringify({ title: i.title.slice(0, 55), host, sourceName: i.sourceName, country: i.country }));
  }
}
main();
