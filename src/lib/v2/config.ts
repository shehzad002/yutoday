/**
 * YuToday V2 controlled publishing config.
 * Defaults are fail-closed: dry-run on, auto-publish off.
 */
export const V2_TARGET_COUNTRIES = ["US", "UK", "CA", "AU"] as const;
export type V2TargetCountry = (typeof V2_TARGET_COUNTRIES)[number];

export const V2_REGION_BY_COUNTRY: Record<V2TargetCountry, string> = {
  US: "united-states",
  UK: "united-kingdom",
  CA: "canada",
  AU: "australia",
};

export function v2DryRunEnabled() {
  return process.env.V2_DRY_RUN !== "false";
}

export function v2AutoPublishEnabled() {
  // Both must be explicitly enabled — never default on.
  return process.env.V2_AUTO_PUBLISH === "true" && process.env.V2_DRY_RUN === "false";
}

/**
 * Whether a person must approve each story before it goes live. On by default,
 * because nothing downstream of the writer can tell that a well-written claim
 * is factually wrong. Set V2_REQUIRE_APPROVAL=false to run the desk unattended.
 */
export function v2RequiresApproval() {
  return process.env.V2_REQUIRE_APPROVAL !== "false";
}

export function v2DailyPublishLimit() {
  const n = Number(process.env.V2_DAILY_LIMIT || 20);
  return Math.min(20, Math.max(0, Number.isFinite(n) ? n : 20));
}

export function v2ImportanceThreshold() {
  return Number(process.env.V2_IMPORTANCE_MIN || 55);
}

export function v2QualityThreshold() {
  return Number(process.env.V2_QUALITY_MIN || 85);
}

export function v2MonthlyBudgetUsd() {
  return Number(process.env.V2_MONTHLY_BUDGET_USD || 150);
}

export function v2MaxResearchPerRun() {
  return Number(process.env.V2_MAX_RESEARCH || 25);
}

/** Scheduled desk runs on Vercel — off only when V2_DESK_CRON=false. */
export function v2DeskCronEnabled() {
  return process.env.V2_DESK_CRON !== "false";
}

/** Smaller than a manual dry-run so a cron invocation stays inside maxDuration. */
export function v2CronMaxDiscover() {
  const n = Number(process.env.V2_CRON_MAX_DISCOVER || 500);
  return Math.min(1500, Math.max(100, Number.isFinite(n) ? n : 500));
}

export function v2CronMaxResearch() {
  const n = Number(process.env.V2_CRON_MAX_RESEARCH || 8);
  return Math.min(40, Math.max(1, Number.isFinite(n) ? n : 8));
}

/** Rough Mistral small chat cost estimate per 1K tokens (USD). */
export const V2_MISTRAL_COST_PER_1K = 0.0002;
