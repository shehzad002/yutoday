import { hostnameFromUrl } from "./utils";

export type ParsedRssItem = {
  title: string;
  url: string;
  description?: string;
  publishedAt?: string;
  sourceName?: string;
  thumbnail?: string;
};

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#038;/g, "&")
    .replace(/&#x2F;/gi, "/")
    .trim();
}

function stripTags(value: string) {
  return decodeXml(value)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tagValue(block: string, names: string[]) {
  for (const name of names) {
    const match = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
    if (match?.[1]) return decodeXml(match[1]);
  }
  return "";
}

function attr(block: string, names: string[], attrName: string) {
  for (const name of names) {
    const match = block.match(
      new RegExp(`<${name}[^>]*\\s${attrName}=["']([^"']+)["'][^>]*/?>`, "i"),
    );
    if (match?.[1]) return decodeXml(match[1]);
  }
  return "";
}

function firstHref(html: string) {
  const match = html.match(/href=["'](https?:\/\/[^"']+)["']/i);
  return match?.[1] ? decodeXml(match[1]) : "";
}

function firstImage(html: string) {
  const match =
    html.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i) ||
    html.match(/url=["'](https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp|gif)[^"']*)["']/i);
  const url = match?.[1] ? decodeXml(match[1]) : "";
  if (!url || /favicon|1x1|pixel|sprite/i.test(url)) return "";
  return url;
}

export async function fetchText(url: string, timeoutMs = 8_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
        "User-Agent": "YuTodayLocalIngest/1.0 (+http://localhost)",
      },
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(timeoutMs)]),
    });
    if (!response.ok) {
      throw new Error(`Feed request failed (${response.status})`);
    }
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

export function parseFeed(xml: string, fallbackName?: string): ParsedRssItem[] {
  const blocks = xml.match(/<item[\s\S]*?<\/item>|<entry[\s\S]*?<\/entry>/gi) || [];
  const items: ParsedRssItem[] = [];

  for (const block of blocks) {
    const rawLink =
      tagValue(block, ["link"]) ||
      attr(block, ["link"], "href") ||
      firstHref(tagValue(block, ["description", "summary", "content"]));
    const descriptionHtml = tagValue(block, ["description", "summary", "content:encoded", "content"]);
    const googleArticle = firstHref(descriptionHtml);
    const url = (
      googleArticle && !/news\.google\.com/i.test(googleArticle) ? googleArticle : rawLink
    ).replace(/&amp;/g, "&");

    const title = stripTags(tagValue(block, ["title"])).replace(/\s+-\s+[^-]+$/, (tail) => {
      return tail.length > 28 ? "" : tail;
    });
    if (!title || !url || !/^https?:\/\//i.test(url)) continue;

    const sourceName =
      tagValue(block, ["source", "dc:creator", "author", "name"]) ||
      fallbackName ||
      hostnameFromUrl(url);
    const publishedAt =
      tagValue(block, ["pubDate", "published", "updated", "dc:date", "date"]) || undefined;
    const thumbnail =
      attr(block, ["media:content", "media:thumbnail", "media:group", "enclosure"], "url") ||
      attr(block, ["itunes:image"], "href") ||
      firstImage(descriptionHtml) ||
      undefined;

    items.push({
      title: title.replace(/\s+\|\s+.+$/, ""),
      url,
      description: stripTags(descriptionHtml)
        .replace(/\b(read more|continue reading|click here)\s*[:\-–]?\s*https?:\/\/\S+/gi, "")
        .replace(/https?:\/\/\S+/gi, "")
        .replace(/\s{2,}/g, " ")
        .trim()
        .slice(0, 600) || undefined,
      publishedAt: publishedAt && !Number.isNaN(Date.parse(publishedAt))
        ? new Date(publishedAt).toISOString()
        : undefined,
      sourceName: stripTags(sourceName),
      thumbnail,
    });
  }

  return items;
}

export async function fetchRssItems(url: string, fallbackName?: string) {
  const xml = await fetchText(url);
  return parseFeed(xml, fallbackName);
}

export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
) {
  const results: R[] = [];
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}
