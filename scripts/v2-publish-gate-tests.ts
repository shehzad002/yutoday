/**
 * The publish path can now write to the live site, so the conditions under
 * which it refuses are frozen here.
 *
 * Run: npx tsx scripts/v2-publish-gate-tests.ts
 */
import { publishV2Article } from "../src/lib/v2/publish";
import { isProtectedKeeper, isPublicArticleSlug, deskOpenedAt, datedSlug } from "../src/lib/keep-pages";
import { KEEP_NEWS_SLUGS } from "../src/lib/keep-slugs.generated";
import type { V2DraftArticle } from "../src/lib/v2/types";

const checks: { name: string; pass: boolean; detail: string }[] = [];
function check(name: string, pass: boolean, detail: string) {
  checks.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, "—", detail.slice(0, 140));
}

function draft(overrides: Partial<V2DraftArticle> = {}): V2DraftArticle {
  return {
    clusterId: "c_test",
    title: "Test story",
    seoTitle: "Test story",
    metaDescription: "d",
    excerpt: "e",
    lead: "l",
    sections: [{ heading: "H", body: "B" }],
    category: "world",
    region: "united-states",
    primaryCountry: "US",
    secondaryCountries: [],
    international: false,
    tags: [],
    keywords: [],
    thumbnail: "",
    images: [],
    sourceUrl: "https://a.example/1",
    sourceName: "A",
    sources: [],
    claims: [],
    wordCount: 400,
    qualityScore: 90,
    importanceScore: 70,
    fillerDetected: false,
    duplicateRisk: "low",
    factualConfidence: "high",
    internalLinks: [],
    status: "READY",
    proposedSlug: "test-story-abcd",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  } as V2DraftArticle;
}

async function main() {
  const env = { ...process.env };
  const restore = () => {
    process.env.V2_DRY_RUN = env.V2_DRY_RUN;
    process.env.V2_AUTO_PUBLISH = env.V2_AUTO_PUBLISH;
    process.env.V2_REQUIRE_APPROVAL = env.V2_REQUIRE_APPROVAL;
  };

  // Dry run is the default and must refuse before anything else is considered.
  process.env.V2_DRY_RUN = "true";
  process.env.V2_AUTO_PUBLISH = "true";
  let result = await publishV2Article(draft());
  check("dry_run_blocks_publish", !result.published && result.reason === "DRY_RUN=true", result.reason);

  process.env.V2_DRY_RUN = "false";
  process.env.V2_AUTO_PUBLISH = "false";
  result = await publishV2Article(draft());
  check("auto_publish_off_blocks", !result.published, result.reason);

  // With both switches on, a person still has to approve by default.
  process.env.V2_AUTO_PUBLISH = "true";
  process.env.V2_REQUIRE_APPROVAL = "true";
  result = await publishV2Article(draft());
  check(
    "approval_required_by_default",
    !result.published && result.reason === "awaiting_human_approval",
    result.reason,
  );

  // A draft that did not pass validation never publishes, approved or not.
  result = await publishV2Article(draft({ status: "HOLD" }), { approvedBy: "tester" });
  check("hold_never_publishes", !result.published && result.reason.startsWith("status="), result.reason);

  // The 67 ranked pages are never overwritten, whoever approves it.
  const keeper = [...KEEP_NEWS_SLUGS][0];
  result = await publishV2Article(draft({ proposedSlug: keeper }), { approvedBy: "tester" });
  check(
    "keeper_slug_never_overwritten",
    !result.published && result.reason.startsWith("keeper_slug:"),
    result.reason,
  );
  check("keeper_is_protected_in_any_mode", isProtectedKeeper(keeper), keeper);

  restore();

  // Old withdrawn pages stay withdrawn; stories published since the desk
  // reopened are public.
  check(
    "old_article_stays_withdrawn",
    !isPublicArticleSlug("some-old-thin-page", "2025-01-01T00:00:00.000Z"),
    deskOpenedAt(),
  );
  check(
    "new_article_is_public",
    isPublicArticleSlug("brand-new-story-1234", new Date().toISOString()),
    deskOpenedAt(),
  );
  check("keeper_public_regardless_of_date", isPublicArticleSlug(keeper, "2020-01-01T00:00:00.000Z"), keeper);

  // A withdrawn URL must stay a hard 404. Letting these reach the prerendered
  // article route served the cached shell with a 200 instead — a soft 404 that
  // Google keeps indexing — so the edge rule is frozen here.
  const day = deskOpenedAt().slice(0, 10);
  const edgeAllows = (slug: string) => {
    const stamped = slug.match(/-(20\d{2}-\d{2}-\d{2})$/)?.[1];
    return KEEP_NEWS_SLUGS.has(slug) || Boolean(stamped && stamped >= day);
  };
  check("edge_blocks_withdrawn_url", !edgeAllows("some-old-thin-page"), "no date, not a keeper");
  check("edge_blocks_undated_new_title", !edgeAllows("brand-new-story-1234"), "undated");
  check("edge_allows_keeper", edgeAllows(keeper), keeper);
  check("edge_allows_todays_story", edgeAllows(`a-real-story-${day}`), day);
  check(
    "edge_blocks_story_dated_before_desk_opened",
    !edgeAllows("an-old-story-2025-04-01"),
    "pre-cutoff date",
  );

  // The slug a story publishes under carries that date, which is what makes it
  // reachable at the edge.
  const stamped = datedSlug("russia-rejects-german-allegations-07d4", "2026-09-09T10:00:00.000Z");
  check("published_slug_is_dated", stamped.endsWith("-2026-09-09"), stamped);
  check("dating_a_slug_twice_does_not_stack", datedSlug(stamped, "2026-09-10T00:00:00.000Z") === stamped, stamped);

  const failed = checks.filter((c) => !c.pass).length;
  console.log("\nSUMMARY", { total: checks.length, failed });
  process.exit(failed ? 1 : 0);
}

void main();
