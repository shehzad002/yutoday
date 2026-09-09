import { listKeptNewsSlugs } from "./keep-pages";
import {
  fetchRemoteCatalog,
  newsApiEnabled,
  postRemoteArticle,
  withdrawExceptRemote,
} from "./remote-catalog";
import { repairArticle } from "./repair-thin";
import { getArticle } from "./store";
import type { Article } from "./types";
import { clampText, cleanHeadline, cleanNewsText } from "./utils";

/** Query-aware SEO polish for known keepers (from GSC Queries.csv). */
const SEO_BOOSTS: Record<
  string,
  { seoTitle: string; metaDescription: string; keywords: string[] }
> = {
  "scotch-college-anti-abortion-lecture-backlash": {
    seoTitle: "Scotch College anti-abortion lecture backlash | What happened",
    metaDescription:
      "Scotch College faces backlash over an anti-abortion lecture. What was said, why parents and alumni reacted, and the latest school response.",
    keywords: [
      "scotch college anti abortion",
      "scotch college abortion",
      "scotch anti abortion",
      "scotch college religion",
    ],
  },
  "rockaqua-p1-pool-robot-ifa-2026-launch": {
    seoTitle: "Rockaqua P1 pool robot at IFA 2026 — launch details",
    metaDescription:
      "Rockaqua P1 pool robot shown at IFA 2026: what it does, launch timing, and how it compares with other pool cleaners.",
    keywords: ["rockaqua p1", "pool robot", "IFA 2026"],
  },
  "wardogs-closed-beta-2-launch-date-how-to-join": {
    seoTitle: "WarDogs Closed Beta 2 launch date and how to join",
    metaDescription:
      "WarDogs Closed Beta 2 start time, how to join, and what players can expect in the next test.",
    keywords: ["wardogs beta 2 start time", "wardogs closed beta 2"],
  },
  "supercars-drops-gen2-holdens-fords-2028": {
    seoTitle: "Supercars drops Gen2 Holdens and Fords for 2028 plans",
    metaDescription:
      "Supercars Gen2 Holden and Ford plans for 2028: what is changing, ZB Commodore notes, and the latest category update.",
    keywords: ["supercars zb commodore 2028 plans", "supercars gen2"],
  },
  "supercars-brake-pad-concerns-enduro-cup": {
    seoTitle: "Supercars brake pad concerns at Enduro Cup — latest update",
    metaDescription:
      "Supercars brake pad issues around Tailem Bend and Ipswich: what teams reported and the latest Enduro Cup update.",
    keywords: ["supercars tailem bend brake pad", "supercars ipswich brake pad"],
  },
  "broncos-confirm-reynolds-will-stay-but-role-unclear-for-2027": {
    seoTitle: "Adam Reynolds 2027: Broncos confirm he stays, role unclear",
    metaDescription:
      "Broncos say Adam Reynolds will stay beyond 2026, but his 2027 role is still unclear. What has been confirmed so far.",
    keywords: ["adam reynolds 2027", "where is adam reynolds going in 2027"],
  },
  "lindsay-clancy-trial-mistrial-update": {
    seoTitle: "Lindsay Clancy trial mistrial update — what the court ruled",
    metaDescription:
      "Latest on the Lindsay Clancy trial mistrial: what the court decided and what happens next in the case.",
    keywords: ["mistrial clancy", "lindsay clancy trial"],
  },
  "supermarket-delivery-failures-frustrate-australians": {
    seoTitle: "Supermarket home delivery failures frustrating Australians",
    metaDescription:
      "Why supermarket home delivery is failing shoppers in Australia, what is going wrong, and how retailers are responding.",
    keywords: ["supermarket home delivery losses", "supermarket delivery australia"],
  },
  "australia-600m-pacific-drug-trafficking-funding": {
    seoTitle: "Australia’s $600m Pacific drug trafficking funding plan",
    metaDescription:
      "Australia commits major Pacific funding against drug trafficking: where the money goes and why the region is a focus.",
    keywords: ["australia pacific drug trafficking", "pacific funding australia"],
  },
  "how-a-polarizing-hitting-approach-took-over-mlb-and-what-happened-wh": {
    seoTitle: "Kristian Campbell, Driveline & MLB’s polarizing hitting approach",
    metaDescription:
      "How a Driveline-style swing helped make Kristian Campbell a $60 million Red Sox prospect — and what happened when MLB pitchers shut it down.",
    keywords: [
      "kristian campbell",
      "driveline baseball",
      "polarizing hitting approach mlb",
      "red sox campbell",
    ],
  },
};

function applySeoBoost(article: Article): Article {
  const boost = SEO_BOOSTS[article.slug];
  if (!boost) {
    const title = cleanHeadline(article.title);
    return {
      ...article,
      title,
      seoTitle: article.seoTitle?.includes("YuToday")
        ? article.seoTitle
        : `${title} | YuToday`,
      metaDescription:
        cleanNewsText(article.metaDescription || article.excerpt || article.lead).slice(0, 160) ||
        clampText(title, 155),
      updatedAt: new Date().toISOString(),
      onDemand: false,
    };
  }
  return {
    ...article,
    seoTitle: boost.seoTitle,
    metaDescription: boost.metaDescription,
    keywords: [...new Set([...(article.keywords || []), ...boost.keywords])].slice(0, 12),
    tags: [...new Set([...(article.tags || []), ...boost.keywords.slice(0, 4)])].slice(0, 12),
    updatedAt: new Date().toISOString(),
    onDemand: false,
  };
}

export type CleanupResult = {
  kept: number;
  withdrawn: number;
  improved: number;
  failed: string[];
  slugsImproved: string[];
  supportedWithdraw: boolean;
};

export async function cleanupCatalogToKeepers(opts: {
  improveLimit?: number;
} = {}): Promise<CleanupResult> {
  const result: CleanupResult = {
    kept: listKeptNewsSlugs().length,
    withdrawn: 0,
    improved: 0,
    failed: [],
    slugsImproved: [],
    supportedWithdraw: false,
  };
  if (!newsApiEnabled()) {
    result.failed.push("NEWS_API not configured");
    return result;
  }

  const keep = listKeptNewsSlugs();
  try {
    const withdrawn = await withdrawExceptRemote(keep);
    result.supportedWithdraw = withdrawn.supported;
    result.withdrawn = withdrawn.withdrawn;
  } catch (error) {
    result.failed.push(
      `withdraw: ${error instanceof Error ? error.message : "withdraw failed"}`,
    );
  }

  const improveLimit = Math.max(1, Math.min(keep.length, opts.improveLimit || 40));
  // Improve highest-value keepers first (SEO boosts + repair).
  const priority = [
    "how-a-polarizing-hitting-approach-took-over-mlb-and-what-happened-wh",
    ...Object.keys(SEO_BOOSTS),
    ...keep.filter((slug) => !(slug in SEO_BOOSTS)),
  ].filter((slug, index, arr) => arr.indexOf(slug) === index)
    .slice(0, improveLimit);

  for (const slug of priority) {
    try {
      let article = await getArticle(slug);
      if (!article) {
        // getArticle hides non-keep; keepers should load. Try once more via repair path.
        result.failed.push(`${slug}: missing`);
        continue;
      }
      const repaired = await repairArticle(article, { force: true });
      if (repaired) article = repaired;
      const next = applySeoBoost(article);
      await postRemoteArticle(next);
      result.improved += 1;
      result.slugsImproved.push(slug);
    } catch (error) {
      result.failed.push(`${slug}: ${error instanceof Error ? error.message : "improve failed"}`);
    }
  }

  // Count how many catalog rows are still outside keep (informational).
  try {
    const catalog = await fetchRemoteCatalog();
    const leftover = catalog.filter((entry) => !keep.includes(entry.slug)).length;
    if (!result.supportedWithdraw && leftover > 0) {
      result.failed.push(
        `api-filter-only: ${leftover} non-keep still in DB (site 404s them; redeploy news-api for SQL withdraw)`,
      );
    }
  } catch {
    // ignore
  }

  return result;
}
