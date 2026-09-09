-- YuToday V2 pipeline tables (additive). Do NOT alter keeper article rows via these tables.
-- Apply manually when activating V2 infra; dry-run uses filesystem under growth/v2/dry-run/.

CREATE TABLE IF NOT EXISTS v2_clusters (
  cluster_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  normalized_title TEXT NOT NULL,
  primary_country TEXT NOT NULL,
  international BOOLEAN NOT NULL DEFAULT FALSE,
  importance INT NOT NULL DEFAULT 0,
  best_tier TEXT NOT NULL DEFAULT 'LOW',
  status TEXT NOT NULL,
  reject_reason TEXT,
  reject_detail TEXT,
  sources_json JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS v2_drafts (
  cluster_id TEXT PRIMARY KEY REFERENCES v2_clusters (cluster_id),
  proposed_slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  region TEXT NOT NULL,
  primary_country TEXT NOT NULL,
  quality_score INT NOT NULL DEFAULT 0,
  word_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  hold_reason TEXT,
  article_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS v2_publish_quota (
  day DATE PRIMARY KEY,
  published INT NOT NULL DEFAULT 0,
  attempted INT NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS v2_drafts_slug_uidx ON v2_drafts (proposed_slug);
