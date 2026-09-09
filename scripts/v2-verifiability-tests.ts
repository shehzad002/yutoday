import { assessVerifiability } from "../src/lib/v2/verifiability";
import type { V2Cluster } from "../src/lib/v2/types";

const base = (overrides: Partial<V2Cluster>): V2Cluster => ({
  clusterId: "test", title: "Government announces emergency action", normalizedTitle: "government announces emergency action", entities: ["Government"], primaryCountry: "US", secondaryCountries: [], international: false,
  sources: [], importance: 70, bestTier: "B", status: "CLUSTERED", createdAt: "2026-01-01", updatedAt: "2026-01-01", ...overrides,
});
const check = (name: string, ok: boolean) => { console.log(ok ? "PASS" : "FAIL", name); if (!ok) process.exitCode = 1; };

const covered = assessVerifiability(base({
  title: "Government announces sanctions after court decision",
  sources: [
    { url: "https://reuters.com/a", name: "Reuters", tier: "B", title: "Government announces sanctions after court decision" },
    { url: "https://apnews.com/b", name: "AP", tier: "B", title: "Court decision prompts government sanctions" },
    { url: "https://bbc.com/c", name: "BBC", tier: "B", title: "Government sanctions follow court ruling" },
  ],
}));
const soft = assessVerifiability(base({
  title: "Analysis: what this means for markets – live updates",
  sources: [
    { url: "https://example.com/a", name: "Example", tier: "C", title: "Analysis: what this means for markets" },
  ],
}));
const syndication = assessVerifiability(base({
  title: "Company announces job cuts", sources: [
    { url: "https://local.example/a", name: "Local 1", tier: "C", title: "Company announces job cuts" },
    { url: "https://local.example/b", name: "Local 2", tier: "C", title: "Company announces job cuts" },
  ],
}));
const twoFamily = assessVerifiability(base({
  title: "Agency issues travel warning after storm",
  sources: [
    { url: "https://reuters.com/storm", name: "Reuters", tier: "B", title: "Agency issues travel warning after storm" },
    { url: "https://bbc.com/storm", name: "BBC", tier: "B", title: "Travel warning issued after storm" },
  ],
}));

check("strong_independent_hard_event_qualified", covered.qualified && covered.score >= 52);
check("soft_single_source_skipped", !soft.qualified && soft.hardDisqualifyReason === "explicit_opinion_or_nonnews");
check("same_family_syndication_skipped", !syndication.qualified && syndication.independentFamilies < 2);
check("two_family_weaker_pool_still_rankable", twoFamily.qualified && twoFamily.independentFamilies === 2);
check("two_family_not_auto_removed_for_score", twoFamily.qualified);
