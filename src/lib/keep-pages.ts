import { KEEP_MODE, KEEP_NEWS_SLUGS } from "./keep-slugs.generated";

/** Public desk is limited to GSC keepers (clicks or meaningful impressions). */
export function keepModeEnabled() {
  return KEEP_MODE || process.env.KEEP_MODE === "1";
}

export function isKeptNewsSlug(slug: string) {
  if (!keepModeEnabled()) return true;
  return KEEP_NEWS_SLUGS.has(slug);
}

/** True for the 67 protected pages regardless of mode — they are never rewritten. */
export function isProtectedKeeper(slug: string) {
  return KEEP_NEWS_SLUGS.has(slug);
}

/**
 * Keep mode exists to make Google drop the thousands of thin URLs the old desk
 * published, which it does by serving them a 404. That has to stay true of the
 * old catalogue while still letting the desk publish again, so the public set
 * is the keepers plus everything published once the desk reopened. Anything
 * written before that moment remains withdrawn.
 */
export function deskOpenedAt() {
  return process.env.V2_DESK_OPEN_AT || "2026-09-09T00:00:00.000Z";
}

export function isPublicArticleSlug(slug: string, publishedAt?: string) {
  if (!keepModeEnabled()) return true;
  if (KEEP_NEWS_SLUGS.has(slug)) return true;
  if (!publishedAt) return false;
  return publishedAt >= deskOpenedAt();
}

export function listKeptNewsSlugs() {
  return [...KEEP_NEWS_SLUGS];
}

export function keptNewsCount() {
  return KEEP_NEWS_SLUGS.size;
}
