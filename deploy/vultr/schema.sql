-- Established news lives here. Never DELETE published rows; set status = withdrawn.

CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  seo_title TEXT NOT NULL DEFAULT '',
  meta_description TEXT NOT NULL DEFAULT '',
  excerpt TEXT NOT NULL DEFAULT '',
  lead TEXT NOT NULL DEFAULT '',
  what_next TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'world',
  region TEXT NOT NULL DEFAULT '',
  thumbnail TEXT NOT NULL DEFAULT '',
  images TEXT[] NOT NULL DEFAULT '{}',
  video_provider TEXT,
  video_id TEXT,
  video_url TEXT,
  source_url TEXT NOT NULL,
  source_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'published'
    CHECK (status IN ('draft', 'published', 'withdrawn')),
  visibility TEXT NOT NULL DEFAULT 'public'
    CHECK (visibility IN ('public', 'on_demand')),
  written_by TEXT NOT NULL DEFAULT 'desk',
  published_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_time_minutes REAL NOT NULL DEFAULT 4,
  views INTEGER NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS articles_source_url_uidx ON articles (source_url);
CREATE INDEX IF NOT EXISTS articles_live_idx
  ON articles (status, visibility, published_at DESC);
CREATE INDEX IF NOT EXISTS articles_category_idx
  ON articles (category, published_at DESC);
CREATE INDEX IF NOT EXISTS articles_region_idx
  ON articles (region, published_at DESC);

CREATE TABLE IF NOT EXISTS article_sections (
  article_id TEXT NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  position SMALLINT NOT NULL,
  heading TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (article_id, position)
);

CREATE TABLE IF NOT EXISTS article_takeaways (
  article_id TEXT NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  position SMALLINT NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (article_id, position)
);

CREATE TABLE IF NOT EXISTS article_faq (
  article_id TEXT NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  position SMALLINT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  PRIMARY KEY (article_id, position)
);

CREATE TABLE IF NOT EXISTS article_tags (
  article_id TEXT NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  PRIMARY KEY (article_id, tag)
);

CREATE TABLE IF NOT EXISTS article_keywords (
  article_id TEXT NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  keyword TEXT NOT NULL,
  PRIMARY KEY (article_id, keyword)
);
