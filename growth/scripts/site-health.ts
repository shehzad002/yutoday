const SITE = "https://yutoday.com";

const PATHS = [
  "/",
  "/latest",
  "/news-sitemap.xml",
  "/sitemap.xml",
  "/robots.txt",
  "/a8f3c91e4b2d70c6e15a9f4d8b3c27e1.txt",
  "/privacy",
  "/about",
  "/ads.txt",
];

async function check(path: string) {
  const url = `${SITE}${path}`;
  const started = Date.now();
  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
      headers: { "User-Agent": "YuTodayGrowthDesk/1.0" },
    });
    const text = await response.text();
    const ms = Date.now() - started;
    const hints: string[] = [];
    if (path === "/news-sitemap.xml") {
      const urls = (text.match(/<loc>/g) || []).length;
      hints.push(`${urls} loc`);
    }
    if (path === "/robots.txt" && !/news-sitemap/i.test(text)) hints.push("missing news sitemap");
    if (path === "/a8f3c91e4b2d70c6e15a9f4d8b3c27e1.txt" && !/a8f3c91e4b2d70c6e15a9f4d8b3c27e1/.test(text)) {
      hints.push("key mismatch");
    }
    if (path === "/" && /Stories are on the way/i.test(text)) hints.push("empty homepage");
    console.log(`${response.status} ${ms}ms ${url}${hints.length ? ` (${hints.join(", ")})` : ""}`);
  } catch (error) {
    console.log(`ERR ${url} ${error instanceof Error ? error.message : error}`);
  }
}

async function main() {
  console.log(`YuToday growth health — ${new Date().toISOString()}`);
  for (const path of PATHS) await check(path);
}

void main();
