import { request as httpsRequest } from "node:https";
import { Resolver } from "node:dns/promises";
import type { BraveNewsResult } from "./types";

const BRAVE_HOST = "api.search.brave.com";
const BRAVE_NEWS_URL = `https://${BRAVE_HOST}/res/v1/news/search`;
/** Stay well under Brave's 50 req/sec ceiling. */
const MAX_BRAVE_PER_SECOND = 20;
const MIN_GAP_MS = 55;

let preferResolvedIp = false;
let cachedBraveIp: { ip: string; until: number } | null = null;

let recentCalls: number[] = [];
let chain: Promise<void> = Promise.resolve();

async function throttleBrave() {
  const run = async () => {
    const now = Date.now();
    recentCalls = recentCalls.filter((stamp) => now - stamp < 1000);
    if (recentCalls.length >= MAX_BRAVE_PER_SECOND) {
      const wait = 1000 - (now - recentCalls[0]) + 5;
      await sleep(Math.max(wait, MIN_GAP_MS));
      recentCalls = recentCalls.filter((stamp) => Date.now() - stamp < 1000);
    } else if (recentCalls.length) {
      const sinceLast = now - recentCalls[recentCalls.length - 1];
      if (sinceLast < MIN_GAP_MS) await sleep(MIN_GAP_MS - sinceLast);
    }
    recentCalls.push(Date.now());
  };
  chain = chain.then(run, run);
  await chain;
}

function isDnsError(error: unknown) {
  const text =
    error instanceof Error ? `${error.message} ${String(error.cause || "")}` : String(error);
  return /ENOTFOUND|EAI_AGAIN|getaddrinfo|nodename nor servname/i.test(text);
}

async function resolveBraveIp() {
  if (cachedBraveIp && cachedBraveIp.until > Date.now()) return cachedBraveIp.ip;
  const resolver = new Resolver();
  resolver.setServers(["8.8.8.8", "1.1.1.1"]);
  const [ip] = await resolver.resolve4(BRAVE_HOST);
  cachedBraveIp = { ip, until: Date.now() + 5 * 60_000 };
  return ip;
}

async function fetchViaResolvedIp(url: URL, apiKey: string) {
  const ip = await resolveBraveIp();
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const req = httpsRequest(
      {
        hostname: ip,
        servername: BRAVE_HOST,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers: {
          Host: BRAVE_HOST,
          Accept: "application/json",
          "X-Subscription-Token": apiKey,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(chunk as Buffer));
        res.on("end", () =>
          resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString("utf8") }),
        );
      },
    );
    req.setTimeout(20_000, () => req.destroy(new Error("Brave request timed out")));
    req.on("error", reject);
    req.end();
  });
}

async function braveGet(url: URL, apiKey: string) {
  if (!preferResolvedIp) {
    try {
      const response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "X-Subscription-Token": apiKey,
        },
        cache: "no-store",
      });
      return { status: response.status, body: await response.text() };
    } catch (error) {
      if (!isDnsError(error)) {
        const detail =
          error instanceof Error
            ? `${error.message}${error.cause ? ` (${String(error.cause)})` : ""}`
            : "fetch failed";
        throw new Error(`Brave news request failed: ${detail}`);
      }
      preferResolvedIp = true;
    }
  }

  try {
    return await fetchViaResolvedIp(url, apiKey);
  } catch (error) {
    const detail =
      error instanceof Error
        ? `${error.message}${error.cause ? ` (${String(error.cause)})` : ""}`
        : "fetch failed";
    throw new Error(`Brave news request failed: ${detail}`);
  }
}

export function newsTimestamp(item: BraveNewsResult) {
  if (item.page_age) {
    const parsed = Date.parse(item.page_age);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (item.age) {
    const match = item.age.match(/(\d+)\s*(minute|hour|day)/i);
    if (match) {
      const amount = Number(match[1]);
      const unit = match[2].toLowerCase();
      const ms = unit.startsWith("minute") ? 60_000 : unit.startsWith("hour") ? 3_600_000 : 86_400_000;
      return Date.now() - amount * ms;
    }
  }
  return 0;
}

export function isFreshEnough(item: BraveNewsResult, maxHours = 24) {
  const stamp = newsTimestamp(item);
  if (!stamp) return true;
  return Date.now() - stamp <= maxHours * 3_600_000;
}

export async function fetchBraveNews(
  query: string,
  count = 20,
  country?: string,
  attempt = 0,
) {
  const apiKey = process.env.BRAVE_SEARCH_API_KEY;
  if (!apiKey) {
    throw new Error("Missing BRAVE_SEARCH_API_KEY. Add it to .env.local");
  }

  await throttleBrave();

  const url = new URL(BRAVE_NEWS_URL);
  url.searchParams.set("q", query);
  url.searchParams.set("count", String(Math.min(count, 50)));
  url.searchParams.set("freshness", "pd");
  url.searchParams.set("extra_snippets", "true");
  url.searchParams.set("safesearch", "moderate");
  url.searchParams.set("country", country || process.env.NEWS_COUNTRY || "US");
  url.searchParams.set("search_lang", process.env.NEWS_LANG || "en");
  url.searchParams.set("spellcheck", "true");

  const response = await braveGet(url, apiKey);

  if (response.status === 429) {
    if (attempt >= 2) {
      throw new Error("Brave news request failed (429): rate limited");
    }
    await sleep(1500);
    return fetchBraveNews(query, count, country, attempt + 1);
  }

  if (response.status < 200 || response.status >= 300) {
    throw new Error(
      `Brave news request failed (${response.status}): ${response.body.slice(0, 240)}`,
    );
  }

  const data = JSON.parse(response.body) as { results?: BraveNewsResult[] };
  return (data.results || [])
    .filter((item) => item.title && item.url)
    .sort((a, b) => newsTimestamp(b) - newsTimestamp(a));
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
