import { existsSync, readFileSync } from "fs";
import { fetchSourceHtml, extractSourcePassages, CORE_ALLOWED_PAGE_ZONES } from "../src/lib/source-article";
import { stripScrapeChromeParagraphs } from "../src/lib/v2/chrome";
import { buildAtomicFacts } from "../src/lib/v2/facts";

function loadEnv() {
  for (const file of [".env.v2.tmp", ".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (!match || process.env[match[1].trim()]) continue;
      process.env[match[1].trim()] = match[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

const cases = [
  {
    id: "burnham",
    title: "Burnham says Britain will continue to act in support of our values after UK launches sanctions",
    entities: ["Andy Burnham", "UK", "Israel", "West Bank"],
    urls: [
      "https://www.theguardian.com/world/2026/sep/08/uk-accuses-israeli-terrorists-ethnic-cleansing-west-bank-government-backing",
      "https://www.the-gazette.co.uk/news/national/26532727.britain-stands-values-andy-burnham-says-west-bank-sanctions/",
    ],
  },
  {
    id: "nfl",
    title: "Patriots at Seahawks: Why the NFL season is opening on a Wednesday",
    entities: ["NFL", "Patriots", "Seahawks"],
    urls: [
      "https://www.cbssports.com/nfl/news/patriots-at-seahawks-why-nfl-season-is-opening-wednesday/",
      "https://www.usatoday.com/story/sports/nfl/2026/09/04/when-does-nfl-season-start-time-tv-week-1-prediction/91598467007/",
    ],
  },
  {
    id: "belljar",
    title: "Danielle Deadwyler Ike Barinholtz Connor Storrie Join Billie Eilish in The Bell Jar",
    entities: ["Danielle Deadwyler", "Billie Eilish", "The Bell Jar"],
    urls: [
      "https://tribune.com.pk/story/2628175/the-bell-jar-adds-danielle-deadwyler-ike-barinholtz-and-connor-storrie-to-cast",
      "https://ca.news.yahoo.com/danielle-deadwyler-ella-beatty-ike-180000404.html",
    ],
  },
  {
    id: "tetris",
    title: "The White House made a Tetris clone. The Tetris Company was not amused.",
    entities: ["White House", "Tetris"],
    urls: [
      "https://arstechnica.com/gaming/2026/09/the-white-house-made-a-tetris-clone-the-tetris-company-was-not-amused/",
      "https://www.theverge.com/games/991451/white-house-pulls-racist-tetris-clone",
    ],
  },
  {
    id: "trump_putin",
    title: "Trump told Putin he wants a swift end to the war in Ukraine",
    entities: ["Trump", "Putin", "Ukraine"],
    urls: [
      "https://www.independent.co.uk/news/world/europe/ukraine-russia-war-live-trump-putin-zelensky-kyiv-missiles-b3046302.html",
      "https://www.yahoo.com/news/articles/trump-told-putin-wants-swift-150028766.html",
    ],
  },
];

async function main() {
  loadEnv();
  for (const item of cases) {
    console.log("\n====", item.id, "====");
    const blocks = [];
    for (const url of item.urls) {
      const html = await fetchSourceHtml(url);
      const passages = html ? extractSourcePassages(html) : [];
      const allowed = passages.filter((p) => CORE_ALLOWED_PAGE_ZONES.has(p.pageZone));
      const { clean } = stripScrapeChromeParagraphs((allowed.length ? allowed : passages).map((p) => p.text));
      console.log(url.slice(0, 72), "allowed", allowed.length, "clean", clean.length);
      for (const [i, p] of clean.slice(0, 8).entries()) {
        console.log(`  P${i} [${(allowed[i]?.pageZone || "?").slice(0, 16)}]`, p.slice(0, 160).replace(/\s+/g, " "));
      }
      blocks.push({ url, paras: clean.slice(0, 12), title: item.title });
    }
    const facts = buildAtomicFacts({
      eventTitle: item.title,
      eventEntities: item.entities,
      cleanBySource: blocks.map((b) => ({ url: b.url, paras: b.paras, tier: "B" as const, title: item.title })),
    });
    console.log("FACTS");
    for (const f of facts.slice(0, 10)) {
      console.log(" ", f.role, f.sourceIds.length, `${f.subject} | ${f.predicate} | ${f.object}`);
    }
    console.log(
      "MULTI",
      facts.filter((f) => f.sourceIds.length >= 2).map((f) => `${f.role}:${f.subject}|${f.predicate}|${f.object}`),
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
