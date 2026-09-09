import { clearThumbnail } from "./media";
import { mapLimit } from "./rss";
import { discoveredFromExtraction, extractSourceParagraphs } from "./source-article";
import type { DiscoveredNewsItem, StoryVideo } from "./types";
import { cleanNewsText, decodeHtmlEntities } from "./utils";
import { unwrapGoogleNewsToPublisher, isGoogleNewsUrl as isGoogleNewsArticleUrl } from "./v2/google-news-resolve";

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

function extractHtmlDescription(html: string) {
  if (!html) return "";
  const keys = ["og:description", "twitter:description", "description"];
  for (const key of keys) {
    const named = html.match(
      new RegExp(
        `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
        "i",
      ),
    );
    const reversed = html.match(
      new RegExp(
        `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
        "i",
      ),
    );
    const raw = named?.[1] || reversed?.[1] || "";
    const text = cleanNewsText(decodeHtmlEntities(raw));
    if (text.length >= 60) return text.slice(0, 500);
  }
  const paragraph = html.match(/<p[^>]*>([\s\S]{80,400}?)<\/p>/i);
  const text = cleanNewsText(decodeHtmlEntities((paragraph?.[1] || "").replace(/<[^>]+>/g, " ")));
  return text.length >= 60 ? text.slice(0, 500) : "";
}

export function extractHtmlImages(html: string, limit = 8) {
  const found: string[] = [];
  const add = (raw?: string) => {
    const image = usableImage(decodeHtmlUrl(raw || ""));
    if (!image || found.includes(image)) return;
    found.push(image);
  };

  const patterns = [
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/gi,
    /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/gi,
    /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/gi,
    /"thumbnailUrl"\s*:\s*"(https?:[^"]+)"/gi,
    /"contentUrl"\s*:\s*"(https?:[^"]+\.(?:jpe?g|png|webp)[^"]*)"/gi,
    /"image"\s*:\s*"(https?:[^"]+)"/gi,
    /"image"\s*:\s*\{\s*"url"\s*:\s*"(https?:[^"]+)"/gi,
    /<img[^>]+src=["'](https?:\/\/[^"']+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["']/gi,
  ];
  for (const pattern of patterns) {
    for (const match of html.matchAll(pattern)) {
      const raw = match[1] || "";
      if (/related|sidebar|widget|avatar|sprite|emoji|icon|logo|share|button|badge/i.test(raw)) {
        continue;
      }
      add(raw);
      if (found.length >= limit) return found;
    }
  }
  return found;
}

export function extractHtmlImage(html: string) {
  return extractHtmlImages(html, 1)[0] || "";
}

function youtubeId(value: string) {
  return (
    value.match(
      /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i,
    )?.[1] || ""
  );
}

function vimeoId(value: string) {
  return value.match(/(?:player\.)?vimeo\.com\/(?:video\/)?(\d+)/i)?.[1] || "";
}

export function extractStoryVideo(html: string): StoryVideo | undefined {
  const blobs = [
    ...html.matchAll(
      /(?:og:video(?::url|:secure_url)?|twitter:player|embedUrl|contentUrl)["'][^>"]*["']([^"']+)/gi,
    ),
    ...html.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi),
    ...html.matchAll(/https?:\/\/(?:www\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)[a-zA-Z0-9_-]{11}/gi),
    ...html.matchAll(/https?:\/\/(?:player\.)?vimeo\.com\/(?:video\/)?\d+/gi),
  ].map((match) => decodeHtmlUrl(match[1] || match[0] || ""));

  for (const value of blobs) {
    const yt = youtubeId(value);
    if (yt) return { provider: "youtube", id: yt, url: `https://www.youtube.com/watch?v=${yt}` };
    const vim = vimeoId(value);
    if (vim) return { provider: "vimeo", id: vim, url: `https://vimeo.com/${vim}` };
  }
  return undefined;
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
  if (!isGoogleNewsArticleUrl(url)) return url;
  const resolved = await unwrapGoogleNewsToPublisher(url);
  return resolved || url;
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

  let pageHtml = googleHtml;
  if (!pageHtml && url) {
    pageHtml = await fetchHtml(
      url,
      isGoogleNewsUrl(url)
        ? { Cookie: GOOGLE_COOKIE, Referer: "https://news.google.com/" }
        : undefined,
    );
  }

  const gallery = extractHtmlImages(pageHtml);
  let image = usableImage(item.thumbnail?.src || item.thumbnail?.original) || gallery[0] || "";
  if (!image) {
    image = await gdeltImageForTitle(item.title);
  }
  const extras = gallery.filter((src) => src !== image).slice(0, 3);
  const pageDek = extractHtmlDescription(pageHtml);
  const paragraphs = extractSourceParagraphs(pageHtml);
  const enriched = discoveredFromExtraction(
    {
      ...item,
      url,
      description:
        item.description && item.description.length >= 80
          ? item.description
          : paragraphs[0] || pageDek || item.description,
    },
    paragraphs,
  );

  return {
    ...enriched,
    thumbnail: image ? { src: image, original: image } : item.thumbnail,
    images: extras,
    video: extractStoryVideo(pageHtml),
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
