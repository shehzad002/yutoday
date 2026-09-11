import { fetchUpstreamImage } from "./fetch-image";
import { getSiteUrl } from "./site";

/** Self-hosted article image Google/social crawlers can fetch (not under /api). */
export function articleImageUrl(slug: string) {
  return `${getSiteUrl()}/img/${encodeURIComponent(slug)}.jpg`;
}

/** Bump when the mark changes so Google recrawls favicon + Organization logo. */
export const LOGO_VERSION = "6";

export function publisherLogoUrl() {
  return `${getSiteUrl()}/publisher-logo?v=${LOGO_VERSION}`;
}

export function faviconUrl(path: string) {
  return `${path}${path.includes("?") ? "&" : "?"}v=${LOGO_VERSION}`;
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
