import { clearThumbnail } from "./media";
import { mapLimit } from "./rss";
import type { DiscoveredNewsItem } from "./types";

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
const GOOGLE_COOKIE = "CONSENT=YES+; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg";
const BATCH_URL = "https://news.google.com/_/DotsSplashUi/data/batchexecute";

const REQUEST_SHELL = [
  ["X", "X", ["X", "X"], null, null, 1, 1, "US:en", null, 1, null, null, null, null, null, 0, 1],
  "X",
  "X",
  1,
  [1, 1, 1],
  1,
  1,
  null,
  0,
  0,
  null,
  0,
];

function isGoogleNewsUrl(url: string) {
  return /news\.google\.com\/(?:rss\/)?articles\//i.test(url);
}

function articleId(url: string) {
  return url.split("/").pop()?.split("?")[0] || "";
}

function usableImage(url?: string) {
  if (!url) return "";
  const cleaned = clearThumbnail(url);
  return /^https?:\/\//i.test(cleaned) ? cleaned : "";
}

function decodeHtmlUrl(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&#038;/g, "&")
    .replace(/&#x2F;/gi, "/")
    .replace(/\\u003d/g, "=")
    .replace(/^\/\//, "https://");
}

export function extractHtmlImage(html: string) {
  const patterns = [
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/i,
    /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/i,
    /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i,
    /"thumbnailUrl"\s*:\s*"(https?:[^"]+)"/i,
    /"image"\s*:\s*"(https?:[^"]+)"/i,
    /"image"\s*:\s*\{\s*"url"\s*:\s*"(https?:[^"]+)"/i,
    /<img[^>]+src=["'](https?:\/\/[^"']+)["']/i,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    const image = usableImage(decodeHtmlUrl(match?.[1] || ""));
    if (image) return image;
  }
  return "";
}

function parseGartUrl(text: string) {
  const cleaned = text.replace(/^\)\]\}'\s*/, "").trim();
  try {
    const rows = JSON.parse(cleaned) as unknown;
    const first = Array.isArray(rows) ? rows[0] : null;
    const payload = Array.isArray(first) ? first[2] : null;
    if (typeof payload === "string") {
      const inner = JSON.parse(payload) as unknown;
      if (Array.isArray(inner) && inner[0] === "garturlres" && typeof inner[1] === "string") {
        return inner[1];
      }
    }
  } catch {
    const match = text.match(/garturlres\\",\\"(https?:\\\/\\\/[^\\"]+)/);
    if (match?.[1]) return match[1].replace(/\\\//g, "/").replace(/\\u003d/g, "=");
    const plain = text.match(/garturlres","(https?:\/\/[^"\\]+)/);
    if (plain?.[1]) return plain[1];
  }
  return "";
}

async function fetchHtml(url: string, extraHeaders?: Record<string, string>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent": BROWSER_UA,
        ...extraHeaders,
      },
      redirect: "follow",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) return "";
    return await response.text();
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

async function publisherUrlFromGoogleHtml(url: string, html: string) {
  const id = articleId(url);
  const signature = html.match(/data-n-a-sg="([^"]+)"/)?.[1];
  const timestamp = html.match(/data-n-a-ts="(\d+)"/)?.[1];
  if (!id || !signature || !timestamp) return "";

  try {
    const payload = JSON.stringify(["garturlreq", REQUEST_SHELL, id, Number(timestamp), signature]);
    const body = new URLSearchParams({
      "f.req": JSON.stringify([[["Fbv4je", payload, null, "generic"]]]),
    });
    const decoded = await fetch(BATCH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "User-Agent": BROWSER_UA,
        Referer: "https://news.google.com/",
        Cookie: GOOGLE_COOKIE,
      },
      body,
      cache: "no-store",
    });
    return parseGartUrl(await decoded.text());
  } catch {
    return "";
  }
}

export async function unwrapGoogleNewsUrl(url: string) {
  if (!isGoogleNewsUrl(url)) return url;
  const html = await fetchHtml(url, { Cookie: GOOGLE_COOKIE, Referer: "https://news.google.com/" });
  return (await publisherUrlFromGoogleHtml(url, html)) || url;
}

export async function fetchPageImage(url: string) {
  if (!url) return "";
  const html = await fetchHtml(
    url,
    isGoogleNewsUrl(url)
      ? { Cookie: GOOGLE_COOKIE, Referer: "https://news.google.com/" }
      : undefined,
  );
  return extractHtmlImage(html);
}

function titleOverlap(left: string, right: string) {
  const tokens = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 3);
  const query = tokens(left);
  if (!query.length) return false;
  const hay = new Set(tokens(right));
  const hits = query.filter((word) => hay.has(word)).length;
  return hits >= Math.min(2, query.length);
}

async function gdeltImageForTitle(title: string) {
  const words = title
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 3)
    .slice(0, 6)
    .join(" ");
  if (!words) return "";
  try {
    const endpoint = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
    endpoint.searchParams.set("query", `${words} sourcelang:english`);
    endpoint.searchParams.set("mode", "ArtList");
    endpoint.searchParams.set("maxrecords", "8");
    endpoint.searchParams.set("timespan", "3d");
    endpoint.searchParams.set("format", "json");
    const response = await fetch(endpoint, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return "";
    const data = (await response.json()) as { articles?: { socialimage?: string; title?: string }[] };
    const hit = (data.articles || []).find(
      (article) => usableImage(article.socialimage) && titleOverlap(title, article.title || ""),
    );
    return usableImage(hit?.socialimage);
  } catch {
    return "";
  }
}

export async function enrichStoryMedia(item: DiscoveredNewsItem): Promise<DiscoveredNewsItem> {
  let url = item.url;
  let googleHtml = "";
  if (isGoogleNewsUrl(url)) {
    googleHtml = await fetchHtml(url, { Cookie: GOOGLE_COOKIE, Referer: "https://news.google.com/" });
    url = (await publisherUrlFromGoogleHtml(url, googleHtml)) || url;
  }

  let image = usableImage(item.thumbnail?.src || item.thumbnail?.original);
  if (!image && googleHtml) {
    image = extractHtmlImage(googleHtml);
  }
  if (!image && url) {
    image = await fetchPageImage(url);
  }
  if (!image) {
    image = await gdeltImageForTitle(item.title);
  }

  return {
    ...item,
    url,
    thumbnail: image ? { src: image, original: image } : item.thumbnail,
  };
}

export async function enrichStories(items: DiscoveredNewsItem[]) {
  return mapLimit(items, 6, (item) => enrichStoryMedia(item));
}

export function pickClusterLead(cluster: DiscoveredNewsItem[]) {
  return [...cluster].sort((left, right) => scoreMedia(right) - scoreMedia(left))[0];
}

function scoreMedia(item: DiscoveredNewsItem) {
  let score = 0;
  if (usableImage(item.thumbnail?.src || item.thumbnail?.original)) score += 8;
  if (!isGoogleNewsUrl(item.url)) score += 5;
  score += Math.min((item.description?.length || 0) / 40, 4);
  score += Math.min((item.extra_snippets?.join("").length || 0) / 80, 3);
  return score;
}
