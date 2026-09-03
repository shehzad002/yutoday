import { fetchUpstreamImage } from "./fetch-image";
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
  return fetchUpstreamImage(rawUrl);
}
