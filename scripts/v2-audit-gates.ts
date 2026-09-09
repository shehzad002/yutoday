/**
 * Adversarial self-checks for V2 third-pass geography + research helpers.
 */
import { classifyStoryCountry, passesCountryFilter } from "../src/lib/v2/country";
import { clusterDiscoveredItems } from "../src/lib/v2/cluster";
import { assessSufficientFacts } from "../src/lib/v2/facts-gate";
import { scoreImportance } from "../src/lib/v2/importance";
import { assertRateLimitBlocksBurst } from "../src/lib/v2/rate-limit";
import { classifySourceTier, sourcePassesGate } from "../src/lib/v2/sources";
import { detectFiller } from "../src/lib/v2/quality";
import { assessOpinionSource } from "../src/lib/v2/opinion";
import { assessOriginality } from "../src/lib/v2/originality";
import { detectScrapeChrome } from "../src/lib/v2/chrome";
import { buildEventSearchQueries } from "../src/lib/v2/research";
import { publishV2Article } from "../src/lib/v2/publish";
import { v2AutoPublishEnabled, v2DryRunEnabled } from "../src/lib/v2/config";
import type { DiscoveredNewsItem } from "../src/lib/types";
import type { V2Cluster, V2DraftArticle } from "../src/lib/v2/types";

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];

function check(name: string, pass: boolean, detail: string) {
  checks.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, "—", detail);
}

function geo(title: string, description = "", hint?: string) {
  return classifyStoryCountry({ title, description, sourceCountryHint: hint });
}

// --- Geography adversarial suite ---
{
  check("geo_nasa_us", geo("NASA mission returns samples to Houston").primary === "US", JSON.stringify(geo("NASA mission returns samples to Houston")));
  check("geo_whitehouse_us", geo("White House announces new immigration rule").primary === "US", "wh");
  check(
    "geo_ontario_ca",
    geo("Ontario government announces new housing funding in Toronto").primary === "CA",
    JSON.stringify(geo("Ontario government announces new housing funding in Toronto")),
  );
  check("geo_rcmp_ca", geo("RCMP investigates major fraud case in Ottawa").primary === "CA", "rcmp");
  check("geo_downing_uk", geo("Downing Street announces new NHS funding plan").primary === "UK", "downing");
  check("geo_uk_parliament", geo("UK Parliament vote passes new security bill in Westminster").primary === "UK", "parl");
  check(
    "geo_afp_au",
    geo("Australian Federal Police charge suspects in Canberra").primary === "AU",
    "afp",
  );
  check(
    "geo_canberra_au",
    geo("Canberra federal government announces defence spending increase").primary === "AU",
    JSON.stringify(geo("Canberra federal government announces defence spending increase")),
  );

  const sg = geo("Singapore local election results reshape parliament", "Voters in Singapore went to the polls.");
  check("geo_singapore_sg", sg.primary === "SG" && !passesCountryFilter(sg), JSON.stringify(sg));

  const sgCo = geo("Singapore company opens new headquarters in Singapore", "The firm said operations stay in Singapore.");
  check("geo_singapore_company_reject", sgCo.primary === "SG" && !passesCountryFilter(sgCo), JSON.stringify(sgCo));

  const hormuz = geo(
    "Iran fires on ships in Strait of Hormuz after US strikes on Iranian tankers",
    "Clashes escalated in the Strait of Hormuz.",
    "GB",
  );
  check(
    "geo_hormuz_intl_not_uk",
    hormuz.primary === "INTL" && hormuz.international && hormuz.primary !== "UK",
    JSON.stringify(hormuz),
  );

  const pmHormuz = geo(
    "British PM comments on Strait of Hormuz clashes",
    "Keir Starmer said the UK is monitoring Iranian attacks in the Strait of Hormuz.",
    "GB",
  );
  check(
    "geo_uk_pm_hormuz_intl",
    pmHormuz.primary === "INTL" && pmHormuz.secondary.includes("UK"),
    JSON.stringify(pmHormuz),
  );

  // F1 / international sports — EVENT venue, not driver nationality
  const italianGp = geo(
    "Antonelli claims first Italian Grand Prix victory in Mercedes debut",
    "Kimi Antonelli won at Monza for Mercedes. Canadian fans watched the Formula 1 race.",
    "CA",
  );
  check(
    "geo_f1_italian_gp_intl_not_ca",
    italianGp.primary === "INTL" && italianGp.international,
    JSON.stringify(italianGp),
  );

  const canadianDriverItaly = geo(
    "Canadian driver races at Italian Grand Prix at Monza",
    "The Formula 1 Italian Grand Prix continued at Monza.",
    "CA",
  );
  check(
    "geo_f1_canadian_driver_italian_gp_intl",
    canadianDriverItaly.primary === "INTL",
    JSON.stringify(canadianDriverItaly),
  );

  check(
    "geo_f1_british_gp_uk",
    geo("Norris wins British Grand Prix at Silverstone").primary === "UK",
    JSON.stringify(geo("Norris wins British Grand Prix at Silverstone")),
  );
  check(
    "geo_f1_canadian_gp_ca",
    geo("Verstappen wins Canadian Grand Prix in Montreal").primary === "CA",
    "ca gp",
  );
  check(
    "geo_f1_australian_gp_au",
    geo("Piastri wins Australian Grand Prix at Albert Park").primary === "AU",
    "au gp",
  );
  check(
    "geo_f1_monaco_gp_intl",
    geo("Leclerc wins Monaco Grand Prix").primary === "INTL",
    "monaco",
  );
  check(
    "geo_epl_arsenal_chelsea_uk",
    geo("Arsenal and Chelsea Secure Wins as Fulham End Three-Game Losing Streak").primary === "UK",
    "epl clubs",
  );
  check(
    "geo_premier_league_uk",
    geo("Premier League title race tightens after weekend results").primary === "UK",
    "epl",
  );
  check(
    "geo_champions_league_intl_not_uk",
    geo(
      "Champions League kicks off 36-team era as English clubs chase first title since 2023",
      "Premier League clubs among the 36 teams competing.",
    ).primary === "INTL",
    "ucl intl",
  );
  check(
    "geo_wsl_uk",
    geo("Liverpool Women Dominate Charlton in WSL Opener Behind Fisk’s Double").primary === "UK",
    "wsl uk",
  );

  const factory = geo(
    "US company opens new factory in Ontario",
    "The American manufacturer said its Canadian plant in Ontario will hire 500 workers.",
  );
  check("geo_us_co_ca_factory", factory.primary === "CA" && factory.secondary.includes("US"), JSON.stringify(factory));

  const caInAu = geo(
    "Canadian mining firm expands operations in Western Australia",
    "The Toronto-based company said its Perth project will begin production.",
  );
  check(
    "geo_ca_company_au_ops",
    caInAu.primary === "AU" || (caInAu.primary === "CA" && caInAu.secondary.includes("AU")),
    JSON.stringify(caInAu),
  );

  const bbcCanada = geo(
    "Ottawa unveils new housing measures for Canadian renters",
    "The Canadian government announced housing steps in Ottawa.",
  );
  check("geo_event_not_publisher", bbcCanada.primary === "CA", JSON.stringify(bbcCanada));

  const mumbai = geo("Mumbai local train strike disrupts evening commute", "Commuters in Mumbai faced delays.");
  check("geo_mumbai_reject", !passesCountryFilter(mumbai), JSON.stringify(mumbai));
}

// clustering
{
  const items: DiscoveredNewsItem[] = [
    {
      title: "Company X cuts 5,000 jobs in restructuring",
      url: "https://www.reuters.com/a",
      sourceName: "Reuters",
      discovery: "publisher-rss",
      publishedAt: new Date().toISOString(),
    },
    {
      title: "Company X announces major layoffs of thousands",
      url: "https://apnews.com/b",
      sourceName: "AP",
      discovery: "publisher-rss",
      publishedAt: new Date().toISOString(),
    },
    {
      title: "Thousands lose jobs at Company X",
      url: "https://www.bbc.com/c",
      sourceName: "BBC",
      discovery: "publisher-rss",
      publishedAt: new Date().toISOString(),
    },
  ];
  const { clusters } = clusterDiscoveredItems(items);
  check("cluster_merges_three", clusters.length === 1, `n=${clusters.length}`);
}

{
  check("source_reuters_B", classifySourceTier("https://www.reuters.com/x") === "B", "ok");
  check("source_whitehouse_A", classifySourceTier("https://www.whitehouse.gov/x") === "A", "ok");
  check("source_gate_B", sourcePassesGate("B", 1), "ok");
}

{
  const thin = assessSufficientFacts({ title: "Something happened", snippets: ["Details are still emerging."] });
  check("facts_reject_thin", !thin.pass, thin.reason || "");
  const rich = assessSufficientFacts({
    title: "Federal Reserve holds rates in Washington on Wednesday",
    snippets: [
      "The Federal Reserve kept its benchmark interest rate unchanged on Wednesday in Washington after policymakers weighed sticky inflation.",
      "Chair Jerome Powell said officials remain data-dependent because price pressures are still above the 2 percent goal.",
      "Markets in New York rose after the decision as traders reduced bets on a near-term cut.",
    ],
  });
  check("facts_accept_rich", rich.pass, `score=${rich.score}`);
}

{
  const high = scoreImportance({
    title: "Federal Reserve holds rates amid sticky inflation",
    description: "The U.S. central bank decision moves markets.",
    sourceCount: 3,
    bestTier: "B",
    independentReputable: 2,
  });
  check("importance_ok", high >= 55, `high=${high}`);
}

{
  check("filler", detectFiller("Stay tuned. Developing story.").length >= 2, "filler");
  check("chrome", detectScrapeChrome("Save this story. Subscribe.").length >= 2, "chrome");
  check("opinion", assessOpinionSource({ title: "Opinion: Why midterms will backfire", url: "/opinion/x" }).isOpinion, "op");
}

{
  const orig = assessOriginality({
    draftTitle: "Company X cuts jobs",
    draftText:
      "Company X said it will cut five thousand jobs across its North American plants starting in October after sales fell. Executives blamed weaker demand and higher borrowing costs.",
    sourceTitles: ["Company X announces job cuts"],
    sourceTexts: [
      "Company X said it will cut five thousand jobs across its North American plants starting in October after sales fell. Executives blamed weaker demand and higher borrowing costs.",
    ],
    sourceUrls: ["https://www.reuters.com/x"],
    entities: ["Company X"],
  });
  check("originality_near_copy", orig.holdSourceDerivative, JSON.stringify(orig.reasons));

  const independent = assessOriginality({
    draftTitle: "Company X to cut 5,000 roles after weak demand",
    draftText:
      "Company X will eliminate 5,000 positions at North American plants beginning in October. Leadership cited softer demand and higher borrowing costs as the drivers.",
    sourceTitles: ["Company X announces job cuts"],
    sourceTexts: [
      "Company X said it will cut five thousand jobs across its North American plants starting in October after sales fell. Executives blamed weaker demand and higher borrowing costs.",
    ],
    sourceUrls: ["https://www.reuters.com/x"],
    entities: ["Company X"],
  });
  check(
    "originality_independent_rewrite_not_bow_fail",
    !independent.holdSourceDerivative || independent.expressionOverlap < 0.52,
    `expr=${independent.expressionOverlap} text=${independent.textSimilarity} hold=${independent.holdSourceDerivative}`,
  );
}

{
  const fakeCluster = {
    title: "Kristian Campbell joins Red Sox Triple-A roster",
    entities: ["Kristian Campbell", "Red Sox"],
    categoryHint: "sports",
    primaryCountry: "US",
    sources: [],
  } as unknown as V2Cluster;
  const qs = buildEventSearchQueries(fakeCluster);
  check(
    "event_queries_not_verbatim",
    qs.length >= 2 && !qs.some((q) => q === fakeCluster.title) && qs.some((q) => /official|mlb|Kristian/i.test(q)),
    qs.join(" || "),
  );
}

{
  const burst = assertRateLimitBlocksBurst(25);
  check("rate_limit", burst.published === 20, JSON.stringify(burst));
}

{
  process.env.V2_DRY_RUN = "true";
  process.env.V2_AUTO_PUBLISH = "false";
  check("dry", v2DryRunEnabled(), "dry");
  check("auto_off", !v2AutoPublishEnabled(), "auto");
  publishV2Article({ status: "READY", proposedSlug: "t" } as V2DraftArticle).then((r) => {
    check("publish_blocked", !r.published, r.reason);
    const failed = checks.filter((c) => !c.pass);
    console.log("\nSUMMARY", { total: checks.length, failed: failed.length });
    if (failed.length) {
      console.error(failed);
      process.exit(1);
    }
  });
}
