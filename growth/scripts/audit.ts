import { mkdirSync, writeFileSync } from "fs";
import path from "path";

const SITE = "https://yutoday.com";
const INDEXNOW_KEY = "a8f3c91e4b2d70c6e15a9f4d8b3c27e1";
const ROOT = path.join(process.cwd(), "growth");

type Finding = {
  level: "ok" | "warn" | "fail";
  id: string;
  message: string;
  fix?: string;
};

type Article = {
  slug: string;
  title: string;
  excerpt?: string;
  publishedAt?: string;
};

async function grab(pathName: string) {
  const url = pathName.startsWith("http") ? pathName : `${SITE}${pathName}`;
  const started = Date.now();
  const response = await fetch(url, {
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
    headers: { "User-Agent": "YuTodayGrowthDesk/1.0" },
  });
  const text = await response.text();
  return { url, status: response.status, ms: Date.now() - started, text };
}

function hoursAgo(value?: string) {
  if (!value) return null;
  const stamp = Date.parse(value);
  if (!Number.isFinite(stamp)) return null;
  return (Date.now() - stamp) / 3_600_000;
}

async function main() {
  const findings: Finding[] = [];
  const pages: Record<string, { status: number; ms: number }> = {};

  const paths = [
    "/",
    "/latest",
    "/news-sitemap.xml",
    "/sitemap.xml",
    "/robots.txt",
    "/ads.txt",
    `/${INDEXNOW_KEY}.txt`,
    "/privacy",
    "/terms",
    "/about",
    "/contact",
    "/editorial-policy",
    "/api/latest",
  ];

  const fetched: Record<string, Awaited<ReturnType<typeof grab>>> = {};
  for (const item of paths) {
    try {
      fetched[item] = await grab(item);
      pages[item] = { status: fetched[item].status, ms: fetched[item].ms };
      if (fetched[item].status >= 400) {
        findings.push({
          level: "fail",
          id: `http-${item}`,
          message: `${item} returned ${fetched[item].status}`,
          fix: "Fix the route or deploy so crawlers get 200.",
        });
      }
    } catch (error) {
      pages[item] = { status: 0, ms: 0 };
      findings.push({
        level: "fail",
        id: `down-${item}`,
        message: `${item} failed: ${error instanceof Error ? error.message : error}`,
        fix: "Site or route is down. Check Vercel.",
      });
    }
  }

  const home = fetched["/"]?.text || "";
  if (/Stories are on the way/i.test(home)) {
    findings.push({
      level: "fail",
      id: "empty-home",
      message: "Homepage shows empty newsroom.",
      fix: "Run production ingest. Catalog may have failed to load.",
    });
  }

  let latest: { total?: number; articles?: Article[] } = {};
  try {
    latest = JSON.parse(fetched["/api/latest"]?.text || "{}") as typeof latest;
  } catch {
    findings.push({
      level: "fail",
      id: "latest-json",
      message: "/api/latest is not JSON.",
      fix: "Check src/app/api/latest/route.ts.",
    });
  }

  const articles = latest.articles || [];
  const newestAge = hoursAgo(articles[0]?.publishedAt);
  if (!articles.length) {
    findings.push({
      level: "fail",
      id: "no-articles",
      message: "No articles in /api/latest.",
      fix: "Trigger /api/cron so Vercel publishes.",
    });
  } else if (newestAge != null && newestAge > 6) {
    findings.push({
      level: "warn",
      id: "stale-desk",
      message: `Newest story is ${newestAge.toFixed(1)}h old.`,
      fix: "Cron or CRON_SECRET may have stalled. Run ingest.",
    });
  } else {
    findings.push({
      level: "ok",
      id: "fresh-desk",
      message: `Newest story ${articles[0]?.title || ""} (${newestAge?.toFixed(1) || "?"}h).`,
    });
  }

  const stubs = articles.filter((article) =>
    /is developing|YuToday is tracking the publicly reported facts/i.test(article.excerpt || ""),
  );
  if (stubs.length >= 3) {
    findings.push({
      level: "warn",
      id: "thin-stubs",
      message: `${stubs.length} of ${articles.length} latest cards look like stub copy.`,
      fix: "Keep Mistral writes on for Vercel in src/lib/ai.ts. Do not skip the briefing.",
    });
  }

  const sitemap = fetched["/news-sitemap.xml"]?.text || "";
  const locCount = (sitemap.match(/<loc>/g) || []).length;
  if (/-\d{4}-\d{2}-\d{2}</.test(sitemap) || /-\d{4}-\d{2}-\d{2}\//.test(sitemap) || /-\d{4}-\d{2}-\d{2}<\/loc>/.test(sitemap)) {
    findings.push({
      level: "ok",
      id: "news-sitemap-dated",
      message: "News sitemap includes current dated slugs.",
    });
  } else if (locCount > 0) {
    findings.push({
      level: "fail",
      id: "news-sitemap-legacy-only",
      message: "News sitemap has URLs but none use the current dated slug format.",
      fix: "Include last-48h public articles in news-sitemap, not only KEEP_NEWS_SLUGS.",
    });
  }

  const fullSitemap = fetched["/sitemap.xml"]?.text || "";
  const tagUrls = (fullSitemap.match(/\/tag\//g) || []).length;
  if (tagUrls > 20) {
    findings.push({
      level: "fail",
      id: "tag-bloat",
      message: `Main sitemap still lists ${tagUrls} tag URLs.`,
      fix: "Remove /tag/* from src/app/sitemap.ts.",
    });
  }

  const about = fetched["/about"]?.text || "";
  if (/og:url[^>]+content="https:\/\/yutoday\.com\/?"/i.test(about) && !/og:url[^>]+content="https:\/\/yutoday\.com\/about"/i.test(about)) {
    findings.push({
      level: "fail",
      id: "about-og",
      message: "/about Open Graph url still points at the homepage.",
      fix: "Set page-specific openGraph.url on static pages.",
    });
  }

  if (locCount < 10) {
    findings.push({
      level: "warn",
      id: "thin-news-sitemap",
      message: `News sitemap has ${locCount} URLs.`,
      fix: "Confirm catalog load and 48h filter in news-sitemap route.",
    });
  } else {
    findings.push({
      level: "ok",
      id: "news-sitemap",
      message: `News sitemap has ${locCount} URLs.`,
    });
  }

  const robots = fetched["/robots.txt"]?.text || "";
  if (/User-agent:\s*GPTBot[\s\S]{0,80}Disallow:\s*\//i.test(robots) && !/User-agent:\s*GPTBot[\s\S]{0,80}Allow:\s*\//i.test(robots)) {
    findings.push({
      level: "warn",
      id: "cf-ai-block",
      message: "robots.txt still blocks GPTBot (Cloudflare managed AI crawler block).",
      fix: "In Cloudflare, turn off the managed AI crawler block. Keep ai-train=no.",
    });
  }
  if (!/news-sitemap\.xml/i.test(robots)) {
    findings.push({
      level: "fail",
      id: "robots-news",
      message: "robots.txt does not list the news sitemap.",
      fix: "Add news-sitemap.xml in src/app/robots.ts.",
    });
  }

  if (!new RegExp(INDEXNOW_KEY).test(fetched[`/${INDEXNOW_KEY}.txt`]?.text || "")) {
    findings.push({
      level: "fail",
      id: "indexnow-key",
      message: "IndexNow key file missing or wrong.",
      fix: `Restore public/${INDEXNOW_KEY}.txt`,
    });
  }

  let sample: { slug?: string; hasNewsArticle?: boolean; hasCanonical?: boolean; thin?: boolean } = {};
  if (articles[0]?.slug) {
    const page = await grab(`/news/${articles[0].slug}`);
    sample = {
      slug: articles[0].slug,
      hasNewsArticle: /NewsArticle/i.test(page.text),
      hasCanonical: /rel="canonical"/i.test(page.text),
      thin: /is developing\. YuToday is tracking/i.test(page.text),
    };
    if (page.status !== 200) {
      findings.push({
        level: "fail",
        id: "story-404",
        message: `/news/${articles[0].slug} returned ${page.status}`,
        fix: "Article in catalog but blob/page missing.",
      });
    }
    if (!sample.hasNewsArticle) {
      findings.push({
        level: "fail",
        id: "no-newsarticle",
        message: "Story page missing NewsArticle JSON-LD.",
        fix: "Check articleJsonLd in src/lib/seo.tsx.",
      });
    }
    if (sample.thin) {
      findings.push({
        level: "warn",
        id: "sample-thin",
        message: "Newest story body still looks like a stub.",
        fix: "Force a real briefing in writeArticleFromNews.",
      });
    }
  }

  try {
    await fetch(`https://www.google.com/ping?sitemap=${encodeURIComponent(`${SITE}/news-sitemap.xml`)}`, {
      signal: AbortSignal.timeout(5000),
    });
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        host: "yutoday.com",
        key: INDEXNOW_KEY,
        keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`,
        urlList: [
          `${SITE}/`,
          `${SITE}/latest`,
          `${SITE}/news-sitemap.xml`,
          ...articles.slice(0, 10).map((article) => `${SITE}/news/${article.slug}`),
        ],
      }),
    });
    findings.push({
      level: "ok",
      id: "pinged",
      message: "Pinged Google sitemap + IndexNow for homepage, latest, and newest stories.",
    });
  } catch (error) {
    findings.push({
      level: "warn",
      id: "ping-failed",
      message: `Index ping failed: ${error instanceof Error ? error.message : error}`,
    });
  }

  const score = Math.max(
    0,
    100 - findings.filter((item) => item.level === "fail").length * 20 - findings.filter((item) => item.level === "warn").length * 8,
  );

  const report = {
    at: new Date().toISOString(),
    score,
    pages,
    latest: {
      total: latest.total || articles.length,
      newest: articles[0]?.title || "",
      newestAgeHours: newestAge,
      stubCards: stubs.length,
    },
    sample,
    newsSitemapUrls: locCount,
    findings,
    next: findings.filter((item) => item.fix).map((item) => item.fix),
  };

  mkdirSync(path.join(ROOT, "reports"), { recursive: true });
  const jsonPath = path.join(ROOT, "reports", "latest.json");
  writeFileSync(jsonPath, JSON.stringify(report, null, 2));

  const status = `# YuToday growth status

Last audit: ${report.at}
Score: **${score}/100**

## Live

| Item | Status |
|---|---|
| Newest story | ${report.latest.newest || "—"} |
| Age | ${newestAge == null ? "—" : `${newestAge.toFixed(1)}h`} |
| Catalog | ${report.latest.total} public stories |
| News sitemap | ${locCount} URLs |
| Stub cards in latest 24 | ${stubs.length} |
| Homepage | ${pages["/"]?.status || "down"} |
| IndexNow ping | ${findings.some((item) => item.id === "pinged") ? "sent" : "failed"} |

## Findings

${findings.map((item) => `- **${item.level.toUpperCase()}** ${item.message}${item.fix ? ` — ${item.fix}` : ""}`).join("\n")}

## Agent next steps

${report.next.length ? report.next.map((item, index) => `${index + 1}. ${item}`).join("\n") : "1. No code fix required. Wait for Google News review and paste 7-day GSC numbers in TRAFFIC.md."}

## Do not touch unless broken

- DNS TXT used for Search Console
- IndexNow key file
- AdSense script in src/app/layout.tsx
`;

  writeFileSync(path.join(ROOT, "STATUS.md"), status);

  console.log(JSON.stringify({ score, newest: report.latest.newest, ageHours: newestAge, findings }, null, 2));
  console.log(`\nWrote ${jsonPath}`);
  console.log(`Wrote ${path.join(ROOT, "STATUS.md")}`);
}

void main();
