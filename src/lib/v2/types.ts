import type { V2TargetCountry } from "./config";
import type { V2EventObject } from "./event";
import type { OriginalityReport } from "./originality";

export type SourceTier = "A" | "B" | "C" | "LOW";

export type V2Status =
  | "DISCOVERED"
  | "REJECTED"
  | "CLUSTERED"
  | "RESEARCHING"
  | "DRAFT"
  | "VALIDATING"
  | "READY"
  | "HOLD"
  | "PUBLISHED";

export type V2RejectReason =
  | "country"
  | "importance"
  | "source"
  | "duplicate_cluster"
  | "duplicate_yutoday"
  | "insufficient_facts"
  | "research_failed"
  | "generation_failed"
  | "validation_failed"
  | "quality"
  | "keeper_conflict"
  | "rate_limit"
  | "budget"
  | "dry_run_hold"
  | "opinion"
  | "originality"
  | "chrome"
  | "source_dominant"
  | "research_more"
  | "conflicting_facts"
  | "fact_graph"
  | "title_fact"
  | "other";

export type V2RiskFlag =
  | "SOURCE_DERIVATIVE"
  | "TITLE_DERIVATIVE"
  | "SINGLE_SOURCE"
  | "SOURCE_DOMINANT"
  | "EXCLUSIVE_SOURCE_DEPENDENCE"
  | "SYNDICATED_SOURCES"
  | "OPINION_SOURCE"
  | "SCRAPE_CHROME"
  | "COUNTRY_UNCERTAIN"
  | "CATEGORY_UNCERTAIN"
  | "LOW_FACT_DENSITY"
  | "QUOTE_DEPENDENT"
  | "PAYWALL_DEPENDENT"
  | "DUPLICATE_RISK"
  | "OLD_EVENT"
  | "SPECULATIVE"
  | "UNSUPPORTED_CLAIMS";

export type V2QualityComponents = {
  sourceIndependence: number;
  originality: number;
  factualCompleteness: number;
  newsworthiness: number;
  multiSourceConfirmation: number;
  independentFraming: number;
  sourceReliability: number;
  attributionQuality: number;
  evidenceDensity: number;
  fillerAbsence: number;
  geographyConfidence: number;
  categoryConfidence: number;
  duplicateOverlapRisk: number;
};

export type V2SourceRef = {
  url: string;
  name: string;
  tier: SourceTier;
  publishedAt?: string;
  title?: string;
  description?: string;
};

export type V2Claim = {
  claim: string;
  sourceUrls: string[];
  confidence: "high" | "medium" | "low";
};

export type V2Cluster = {
  clusterId: string;
  title: string;
  normalizedTitle: string;
  entities: string[];
  primaryCountry: V2TargetCountry | "INTL" | "OTHER";
  secondaryCountries: string[];
  international: boolean;
  countryConfidence?: "high" | "medium" | "low";
  countryReason?: string;
  categoryHint?: string;
  sources: V2SourceRef[];
  importance: number;
  /** Upstream-only ranking signal; never a publish or fact-validity gate. */
  verifiabilityScore?: number;
  verifiabilityReasons?: string[];
  bestTier: SourceTier;
  status: V2Status;
  rejectReason?: V2RejectReason;
  rejectDetail?: string;
  createdAt: string;
  updatedAt: string;
};

export type V2DraftArticle = {
  clusterId: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  excerpt: string;
  lead: string;
  sections: { heading: string; body: string }[];
  category: string;
  region: string;
  primaryCountry: V2TargetCountry | "INTL";
  secondaryCountries: string[];
  international: boolean;
  tags: string[];
  keywords: string[];
  thumbnail: string;
  images: string[];
  imageAlt?: string;
  sourceUrl: string;
  sourceName: string;
  sources: V2SourceRef[];
  claims: V2Claim[];
  wordCount: number;
  qualityScore: number;
  qualityComponents?: V2QualityComponents;
  originalityScore?: number;
  dominantSourceRatio?: number;
  titleSimilarity?: number;
  textSimilarity?: number;
  expressionOverlap?: number;
  multiSupportedFactCount?: number;
  verifiedFactCount?: number;
  independentSourceCount?: number;
  primarySourceCount?: number;
  importanceScore: number;
  fillerDetected: boolean;
  duplicateRisk: "low" | "medium" | "high";
  factualConfidence: "high" | "medium" | "low";
  riskFlags?: V2RiskFlag[];
  readyExplanation?: string;
  event?: V2EventObject;
  originality?: OriginalityReport;
  internalLinks: { slug: string; label: string }[];
  status: V2Status;
  holdReason?: string;
  proposedSlug: string;
  createdAt: string;
  updatedAt: string;
};

export type V2PipelineStats = {
  discovered: number;
  countryRejected: number;
  duplicateClustered: number;
  lowImportance: number;
  poorSource: number;
  opinionRejected: number;
  insufficientFacts: number;
  keeperConflicts: number;
  researched: number;
  drafts: number;
  validationFailures: number;
  originalityHolds: number;
  sourceDominanceHolds: number;
  researchMoreHolds: number;
  ready: number;
  published: number;
  held: number;
  avgQuality: number;
  aiCalls: number;
  estimatedAiCostUsd: number;
  discovered_US: number;
  discovered_UK: number;
  discovered_CA: number;
  discovered_AU: number;
  ready_US: number;
  ready_UK: number;
  ready_CA: number;
  ready_AU: number;
  notes: string[];
  warnings: string[];
};
