import { v2AutoPublishEnabled, v2DryRunEnabled, v2RequiresApproval } from "./config";
import { canPublishAnother, recordPublishAttempt } from "./rate-limit";
import { isProtectedKeeper } from "../keep-pages";
import { saveArticle } from "../store";
import { v2DraftToArticle } from "./to-article";
import type { V2DraftArticle } from "./types";

export type PublishAttempt = {
  published: boolean;
  reason: string;
  slug?: string;
};

/**
 * Production publish gate.
 *
 * Two things stand between a validated draft and the live site. The dry-run and
 * auto-publish switches decide whether the pipeline may publish at all, and the
 * approval requirement decides whether a person has to say yes first. Approval
 * is granted per draft by the review queue, so turning the site fully automatic
 * is one flag rather than a rewrite of this path.
 */
export async function publishV2Article(
  draft: V2DraftArticle,
  options: { approvedBy?: string } = {},
): Promise<PublishAttempt> {
  if (v2DryRunEnabled()) {
    return { published: false, reason: "DRY_RUN=true" };
  }
  if (!v2AutoPublishEnabled()) {
    return { published: false, reason: "AUTO_PUBLISH!=true" };
  }
  if (draft.status !== "READY") {
    return { published: false, reason: `status=${draft.status}` };
  }
  if (v2RequiresApproval() && !options.approvedBy) {
    return { published: false, reason: "awaiting_human_approval" };
  }

  // The 67 pages the site already ranks for are never overwritten by a new
  // story, whoever approved it.
  if (isProtectedKeeper(draft.proposedSlug)) {
    return { published: false, reason: `keeper_slug:${draft.proposedSlug}` };
  }

  const gate = canPublishAnother();
  if (!gate.allowed) {
    recordPublishAttempt(false);
    return { published: false, reason: `rate_limit:${gate.publishedToday}/${gate.limit}` };
  }

  try {
    const article = await v2DraftToArticle(draft);
    await saveArticle(article);
    recordPublishAttempt(true);
    return { published: true, reason: options.approvedBy ? `approved:${options.approvedBy}` : "auto", slug: article.slug };
  } catch (error) {
    recordPublishAttempt(false);
    return {
      published: false,
      reason: `publish_failed:${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
