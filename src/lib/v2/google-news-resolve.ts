/**
 * Resolve Google News article wrappers to publisher URLs.
 * Prefer real publisher pages; fail closed to "" when unresolved (caller may search elsewhere).
 */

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

export function isGoogleNewsUrl(url: string) {
  return /news\.google\.com\/(?:rss\/)?articles\//i.test(url);
}

function articleId(url: string) {
  return url.split("/").pop()?.split("?")[0] || "";
}

function looksPublisherUrl(url: string) {
  if (!/^https?:\/\//i.test(url)) return false;
  if (/news\.google\.|google\.com\/|gstatic\.|googleapis\./i.test(url)) return false;
  if (/accounts\.google|youtube\.com|schema\.org/i.test(url)) return false;
  return true;
}

/** Best-effort decode of Google News article id payloads that embed a publisher URL. */
export function decodeGoogleNewsArticleId(id: string): string {
  if (!id || id.length < 20) return "";
  const variants = [id, id.replace(/-/g, "+").replace(/_/g, "/")];
  for (const v of variants) {
    for (const pad of ["", "=", "==", "==="]) {
      try {
        const buf = Buffer.from(v + pad, "base64");
        // Search latin1 / binary for http(s) URLs
        const latin = buf.toString("latin1");
        const m = latin.match(/https?:\/\/[a-zA-Z0-9][-a-zA-Z0-9.]*\.[a-zA-Z]{2,}[^\s\x00-\x1f"'<>\\]{0,300}/);
        if (m && looksPublisherUrl(m[0])) {
          return m[0].replace(/[.,);]+$/, "");
        }
        // Nested base64 blobs inside protobuf
        const inner = latin.match(/AU_[A-Za-z0-9+/=_-]{40,}/);
        if (inner) {
          const nested = decodeGoogleNewsArticleId(inner[0].replace(/^AU_/, ""));
          if (nested) return nested;
        }
      } catch {
        /* try next */
      }
    }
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
        return looksPublisherUrl(inner[1]) ? inner[1] : "";
      }
    }
  } catch {
    const match = text.match(/garturlres\\",\\"(https?:\\\/\\\/[^\\"]+)/);
    if (match?.[1]) {
      const u = match[1].replace(/\\\//g, "/").replace(/\\u003d/g, "=");
      if (looksPublisherUrl(u)) return u;
    }
    const plain = text.match(/garturlres","(https?:\/\/[^"\\]+)/);
    if (plain?.[1] && looksPublisherUrl(plain[1])) return plain[1];
  }
  return "";
}

async function fetchHtml(url: string, extraHeaders?: Record<string, string>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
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
    if (!response.ok) return { html: "", finalUrl: "" };
    const finalUrl = response.url || url;
    const html = await response.text();
    return { html, finalUrl };
  } catch {
    return { html: "", finalUrl: "" };
  } finally {
    clearTimeout(timer);
  }
}

function extractPublisherFromHtml(html: string): string {
  if (!html) return "";
  const patterns = [
    /<meta[^>]+property=["']og:url["'][^>]+content=["'](https?:\/\/[^"']+)["']/i,
    /<meta[^>]+content=["'](https?:\/\/[^"']+)["'][^>]+property=["']og:url["']/i,
    /<link[^>]+rel=["']canonical["'][^>]+href=["'](https?:\/\/[^"']+)["']/i,
    /<link[^>]+href=["'](https?:\/\/[^"']+)["'][^>]+rel=["']canonical["']/i,
    /data-n-href=["'](https?:\/\/[^"']+)["']/i,
    /"canonicalUrl"\s*:\s*"(https?:\\\/\\\/[^"]+)"/i,
    /"articleUrl"\s*:\s*"(https?:\\\/\\\/[^"]+)"/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (!m?.[1]) continue;
    const u = m[1].replace(/\\\//g, "/").replace(/\\u003d/g, "=");
    if (looksPublisherUrl(u)) return u;
  }
  // External article links in the page (first plausible publisher href)
  for (const m of html.matchAll(/href=["'](https?:\/\/(?!news\.google|www\.google|accounts\.google)[^"']+)["']/gi)) {
    const u = m[1];
    if (looksPublisherUrl(u) && !/\.(css|js|png|jpg|gif|svg|ico)(\?|$)/i.test(u)) {
      if (/\/(20\d{2}|news|article|story|sport|politics)\b/i.test(u) || u.split("/").length >= 5) {
        return u;
      }
    }
  }
  return "";
}

async function publisherUrlFromBatch(url: string, html: string) {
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
      signal: AbortSignal.timeout(8_000),
    });
    return parseGartUrl(await decoded.text());
  } catch {
    return "";
  }
}

export type GoogleNewsResolveResult = {
  url: string;
  method: "passthrough" | "article_id" | "html_meta" | "batch" | "redirect" | "failed";
};

/**
 * Resolve a Google News article URL to a publisher URL when reasonably possible.
 * Returns "" on failure (does not echo the google URL).
 */
export async function resolveGoogleNewsPublisherUrl(url: string): Promise<GoogleNewsResolveResult> {
  if (!url) return { url: "", method: "failed" };
  if (!isGoogleNewsUrl(url)) return { url, method: "passthrough" };

  // 1) Cheap local decode of article id
  const id = articleId(url);
  const decoded = decodeGoogleNewsArticleId(id);
  if (decoded) return { url: decoded, method: "article_id" };

  // 2) Fetch splash / article page once
  const { html, finalUrl } = await fetchHtml(url, {
    Cookie: GOOGLE_COOKIE,
    Referer: "https://news.google.com/",
  });
  if (finalUrl && looksPublisherUrl(finalUrl)) {
    return { url: finalUrl, method: "redirect" };
  }

  // 3) Meta / link extraction from HTML
  const fromHtml = extractPublisherFromHtml(html);
  if (fromHtml) return { url: fromHtml, method: "html_meta" };

  // 4) Legacy batchexecute (when signatures present)
  const fromBatch = await publisherUrlFromBatch(url, html);
  if (fromBatch) return { url: fromBatch, method: "batch" };

  return { url: "", method: "failed" };
}

/** Convenience: publisher URL or "" (never returns google news URL). */
export async function unwrapGoogleNewsToPublisher(url: string): Promise<string> {
  const r = await resolveGoogleNewsPublisherUrl(url);
  if (r.method === "passthrough") return r.url;
  return r.url;
}
