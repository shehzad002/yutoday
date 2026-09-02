import { getSiteUrl } from "./site";

/** Self-hosted article image Google/social crawlers can fetch (not under /api). */
export function articleImageUrl(slug: string) {
  return `${getSiteUrl()}/img/${encodeURIComponent(slug)}`;
}

export function publisherLogoUrl() {
  return `${getSiteUrl()}/publisher-logo`;
}

export function defaultOgImageUrl() {
  return `${getSiteUrl()}/opengraph-image`;
}

export async function fetchRemoteImage(rawUrl: string): Promise<{
  body: ArrayBuffer;
  contentType: string;
} | null> {
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return null;
  }
  if (target.protocol !== "https:" && target.protocol !== "http:") return null;

  try {
    const upstream = await fetch(target, {
      headers: {
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        "User-Agent":
          "Mozilla/5.0 (compatible; YuTodayBot/1.0; +https://yutoday.com)",
      },
      next: { revalidate: 86400 },
    });
    if (!upstream.ok) return null;
    const type = (upstream.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const body = await upstream.arrayBuffer();
    const isImage =
      type.startsWith("image/") || type === "application/octet-stream" || type === "";
    if (!isImage || body.byteLength < 80) return null;
    return { body, contentType: type || "image/jpeg" };
  } catch {
    return null;
  }
}
