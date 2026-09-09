import { isNearDuplicateTitle, normalizeHeadline } from "../dedupe";
import { isKeptNewsSlug, listKeptNewsSlugs } from "../keep-pages";
import type { Article } from "../types";
import type { V2Cluster } from "./types";

export type KeeperConflict = {
  conflict: boolean;
  keeperSlug?: string;
  action: "none" | "hold_review";
  detail?: string;
};

/**
 * Protect GSC keepers: never create a competing URL for the same event.
 * Matching clusters go to HOLD for human review — never auto-overwrite.
 */
export function checkKeeperConflict(
  cluster: V2Cluster,
  existingArticles: Pick<Article, "slug" | "title" | "sourceUrl">[],
): KeeperConflict {
  const keepers = new Set(listKeptNewsSlugs());

  for (const article of existingArticles) {
    if (!keepers.has(article.slug) && !isKeptNewsSlug(article.slug)) continue;
    if (isNearDuplicateTitle(cluster.title, article.title)) {
      return {
        conflict: true,
        keeperSlug: article.slug,
        action: "hold_review",
        detail: `near_title_match:${article.slug}`,
      };
    }
    for (const src of cluster.sources) {
      if (article.sourceUrl && src.url) {
        try {
          const a = new URL(article.sourceUrl).hostname.replace(/^www\./, "");
          const b = new URL(src.url).hostname.replace(/^www\./, "");
          if (
            a === b &&
            normalizeHeadline(cluster.title).slice(0, 40) ===
              normalizeHeadline(article.title).slice(0, 40)
          ) {
            return {
              conflict: true,
              keeperSlug: article.slug,
              action: "hold_review",
              detail: `same_host_title:${article.slug}`,
            };
          }
        } catch {
          /* ignore */
        }
      }
    }
  }

  // Proposed slug collision with keeper
  const proposed = cluster.normalizedTitle.replace(/\s+/g, "-").slice(0, 80);
  if (keepers.has(proposed) || isKeptNewsSlug(proposed)) {
    return {
      conflict: true,
      keeperSlug: proposed,
      action: "hold_review",
      detail: "slug_collision",
    };
  }

  return { conflict: false, action: "none" };
}

/** Absolute ban: V2 must never mutate these fields on keepers. */
export const KEEPER_IMMUTABLE_FIELDS = [
  "slug",
  "publishedAt",
  "canonical",
  "sourceUrl",
] as const;
