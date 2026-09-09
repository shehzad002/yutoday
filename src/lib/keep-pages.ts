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

/**
 * Stories from the reopened desk carry their publication date at the end of the
 * slug. The date has to be in the URL because the edge decides whether a page
 * exists before anything can read the catalogue, and a story must be reachable
 * the moment it is published rather than at the next deploy.
 */
export function datedSlug(base: string, publishedAt: string): string {
  const day = publishedAt.slice(0, 10);
  return DESK_SLUG_DATE.test(base) ? base : `${base}-${day}`;
}

const DESK_SLUG_DATE = /-(20\d{2}-\d{2}-\d{2})$/;

/** The publication date a desk slug carries, or null for older URLs. */
export function slugPublishedOn(slug: string): string | null {
  return slug.match(DESK_SLUG_DATE)?.[1] ?? null;
}

export function isPublicArticleSlug(slug: string, publishedAt?: string) {
  if (!keepModeEnabled()) return true;
  if (KEEP_NEWS_SLUGS.has(slug)) return true;
  const stamped = slugPublishedOn(slug);
  if (stamped) return stamped >= deskOpenedAt().slice(0, 10);
  if (!publishedAt) return false;
  return publishedAt >= deskOpenedAt();
}

export function listKeptNewsSlugs() {
  return [...KEEP_NEWS_SLUGS];
}

export function keptNewsCount() {
  return KEEP_NEWS_SLUGS.size;
}
