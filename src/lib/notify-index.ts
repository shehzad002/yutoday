import { getSiteUrl } from "./site";

export const INDEXNOW_KEY = "a8f3c91e4b2d70c6e15a9f4d8b3c27e1";

function articleUrl(slug: string) {
  return `${getSiteUrl()}/news/${slug}`;
}

async function ping(url: string, init?: RequestInit) {
  try {
    await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    console.warn("[index] ping failed", url, error);
  }
}

export async function notifySearchEngines(slugs: string[] = []) {
  const site = getSiteUrl();
  const sitemap = `${site}/news-sitemap.xml`;
  const urls = [
    `${site}/`,
    `${site}/latest`,
    sitemap,
    ...slugs.slice(0, 40).map(articleUrl),
  ];

  await Promise.all([
    ping(`https://www.google.com/ping?sitemap=${encodeURIComponent(sitemap)}`),
    ping("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(site).host,
        key: INDEXNOW_KEY,
        keyLocation: `${site}/${INDEXNOW_KEY}.txt`,
        urlList: urls,
      }),
    }),
  ]);
}
