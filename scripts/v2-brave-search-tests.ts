import {
  buildBraveQueries,
  emptyBraveStats,
  filterBraveHit,
  isBraveSearchEnabled,
  shouldInvokeBrave,
} from "../src/lib/v2/brave-search";
import type { EventSpine } from "../src/lib/v2/same-event";
import type { V2Cluster } from "../src/lib/v2/types";

function check(name: string, ok: boolean, detail = "") {
  if (!ok) {
    console.error("FAIL", name, detail);
    process.exitCode = 1;
    return;
  }
  console.log("PASS", name);
}

const spine: EventSpine = {
  eventType: "other",
  primaryEntities: ["Canada"],
  secondaryEntities: ["United States"],
  action: "imposed",
  object: "tariffs",
  location: "Canada",
  jurisdiction: null,
  competitionOrInstitution: null,
  eventDate: null,
  resultOrStatus: null,
  signature: "ent:canada",
  distinctiveTokens: ["tariffs"],
};

const cluster = {
  title: "Canada retaliatory tariffs on US goods take effect",
  primaryCountry: "CA",
  importance: 70,
  sources: [],
} as unknown as V2Cluster;

check("brave_default_off", isBraveSearchEnabled(false) === false);
check("empty_stats_not_invoked", emptyBraveStats(false).invoked === false);

const queries = buildBraveQueries(cluster, spine);
check("query_count", queries.length >= 1 && queries.length <= 2, queries.join(" | "));
check("query_not_full_headline", queries.every((q) => q.length < 80 && !/take effect/i.test(q)), queries.join(" | "));
check("query_has_entity_action", queries.some((q) => /canada/i.test(q) && /impos|tariff/i.test(q)), queries.join(" | "));

const seenUrls = new Set<string>();
const seenFamilies = new Set<string>(["thehill.com"]);
const keys = ["canada", "tariffs", "retaliatory"];
check(
  "reject_same_family",
  filterBraveHit(
    {
      url: "https://thehill.com/business/canada-tariffs",
      domain: "thehill.com",
      title: "Canada tariffs",
      snippet: "Canada retaliatory tariffs",
      query: "Canada tariffs",
      freshness: "pd",
    },
    { seenUrls, seenFamilies, eventKeys: keys },
  ) === "same_family",
);
check(
  "reject_yahoo",
  filterBraveHit(
    {
      url: "https://www.yahoo.com/news/canada-tariffs.html",
      domain: "yahoo.com",
      title: "Canada tariffs",
      snippet: "Canada retaliatory tariffs",
      query: "Canada tariffs",
      freshness: "pd",
    },
    { seenUrls, seenFamilies: new Set(), eventKeys: keys },
  ) === "syndication_wrapper",
);
check(
  "reject_opinion",
  filterBraveHit(
    {
      url: "https://www.theguardian.com/commentisfree/2026/sep/08/canada-tariffs",
      domain: "theguardian.com",
      title: "Opinion: Canada tariffs",
      snippet: "Canada retaliatory tariffs",
      query: "Canada tariffs",
      freshness: "pd",
    },
    { seenUrls, seenFamilies: new Set(), eventKeys: keys },
  ) === "opinion_editorial",
);
check(
  "reject_unrelated",
  filterBraveHit(
    {
      url: "https://www.bbc.com/sport/football",
      domain: "bbc.com",
      title: "Premier League scores",
      snippet: "Live football",
      query: "Canada tariffs",
      freshness: "pd",
    },
    { seenUrls, seenFamilies: new Set(), eventKeys: keys },
  ) === "unrelated",
);
check(
  "keep_independent",
  filterBraveHit(
    {
      url: "https://www.cbsnews.com/news/canada-retaliatory-tariffs-us-goods/",
      domain: "cbsnews.com",
      title: "Canada retaliatory tariffs on US goods",
      snippet: "Canada imposed retaliatory tariffs",
      query: "Canada tariffs",
      freshness: "pd",
    },
    { seenUrls, seenFamilies: new Set(), eventKeys: keys },
  ) === null,
);
check("invoke_missing_second", shouldInvokeBrave({ importance: 70, independentFamilies: 1, sourcesUsed: 1, sameEventReject: 0 }).ok);
check("skip_sufficient", !shouldInvokeBrave({ importance: 70, independentFamilies: 2, sourcesUsed: 2, sameEventReject: 0, verifiedMultiCore: 1 }).ok);
check("invoke_no_shared_core", shouldInvokeBrave({ importance: 70, independentFamilies: 2, sourcesUsed: 2, sameEventReject: 0, verifiedMultiCore: 0 }).ok);

if (process.exitCode) process.exit(process.exitCode);
console.log("SUMMARY ok");
