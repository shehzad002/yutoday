/**
 * Google News resolver unit tests + Spider-Man title-similarity regression.
 * Run: npx tsx scripts/v2-resolver-tests.ts
 */
import { decodeGoogleNewsArticleId, isGoogleNewsUrl, resolveGoogleNewsPublisherUrl } from "../src/lib/v2/google-news-resolve";
import { assessOriginality } from "../src/lib/v2/originality";
import { classifyStoryCountry } from "../src/lib/v2/country";

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];

function check(name: string, pass: boolean, detail: string) {
  checks.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, "—", detail.slice(0, 140));
}

check("is_google_news", isGoogleNewsUrl("https://news.google.com/rss/articles/CBMiabc"), "ok");
check("not_google_news", !isGoogleNewsUrl("https://www.reuters.com/world/x"), "ok");

// Synthetic article id with embedded publisher URL (base64 of a string containing https://...)
{
  const embedded = "xxhttps://www.reuters.com/world/example-story-123yy";
  const id = Buffer.from(embedded, "latin1").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const decoded = decodeGoogleNewsArticleId(id);
  check("decode_embedded_publisher", decoded.includes("reuters.com/world/example"), decoded || "empty");
}

check(
  "decode_garbage_empty",
  decodeGoogleNewsArticleId("not-valid!!!") === "",
  "empty",
);

// Passthrough non-google
{
  resolveGoogleNewsPublisherUrl("https://www.bbc.com/news/x").then((r) => {
    check("resolve_passthrough", r.method === "passthrough" && r.url.includes("bbc.com"), JSON.stringify(r));

    // Spider-Man: unavoidable entities — must NOT hold title derivative
    const spider = assessOriginality({
      draftTitle: "Spider-Man: Brand New Day Tops UK Box Office for Sixth Weekend",
      draftText:
        "Spider-Man: Brand New Day led the UK box office for a sixth weekend. Exhibitors said ticket sales remained strong across multiplexes.",
      sourceTitles: ["‘Spider-Man: Brand New Day’ Topping Box Office for Sixth Weekend in a Row"],
      sourceTexts: [
        "Spider-Man: Brand New Day is topping the box office for a sixth weekend in a row, according to studio estimates released Sunday.",
      ],
      sourceUrls: ["https://www.hollywoodreporter.com/movies/x"],
      entities: ["Spider-Man", "Brand New Day", "UK"],
    });
    check(
      "title_spiderman_entities_not_derivative",
      !spider.holdTitleDerivative && spider.titleExpressionSimilarity < 0.55,
      `titleSim=${spider.titleSimilarity} titleExpr=${spider.titleExpressionSimilarity} reasons=${spider.reasons.join(",")}`,
    );

    // Copied headline construction should still fail
    const copyTitle = assessOriginality({
      draftTitle: "Spider-Man: Brand New Day Topping Box Office for Sixth Weekend in a Row",
      draftText: "Brief note.",
      sourceTitles: ["Spider-Man: Brand New Day Topping Box Office for Sixth Weekend in a Row"],
      sourceTexts: ["Spider-Man: Brand New Day is topping the box office for a sixth weekend in a row."],
      sourceUrls: ["https://www.hollywoodreporter.com/movies/y"],
      entities: ["Spider-Man", "Brand New Day"],
    });
    check("title_exact_copy_fails", copyTitle.holdTitleDerivative, JSON.stringify(copyTitle.reasons));

    const antonelli = classifyStoryCountry({
      title: "Antonelli Claims First Italian GP Victory in Mercedes Debut",
      description: "Kimi Antonelli won the Italian Grand Prix at Monza.",
      sourceCountryHint: "CA",
    });
    check("geo_antonelli_ready_case", antonelli.primary === "INTL", JSON.stringify(antonelli));

    const failed = checks.filter((c) => !c.pass);
    console.log("\nSUMMARY", { total: checks.length, failed: failed.length });
    if (failed.length) {
      console.error(failed);
      process.exit(1);
    }
  });
}
