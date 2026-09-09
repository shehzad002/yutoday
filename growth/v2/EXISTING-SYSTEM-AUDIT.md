# Existing system audit — YuToday (pre–V2)

**Date:** 2026-09-07  
**Scope:** Read-only inspection of the live publishing/ingestion stack before building V2.  
**Mass publishing status:** **OFF** (`KEEP_MODE = true` → `ingestNews()` short-circuits).

---

## Verdict

The site is in **GSC keeper-only mode** (~67 live articles). Discovery/AI/repair code still exists but cannot mass-publish while keep mode is on. V2 must be built as a **separate controlled pipeline** that:

- never flips `KEEP_MODE` off casually
- never re-enables Vultr mass ingest
- never auto-publishes until explicitly authorized
- never mutates keeper slugs/canonicals/content automatically

---

## 1. News APIs / providers

| Provider | Role | Env / flags | Files |
|----------|------|-------------|-------|
| Google News RSS | Primary discovery | `GOOGLE_NEWS_RSS_ENABLED` (default on) | `src/lib/google-news.ts`, `discovery.ts` |
| Publisher RSS (~228 feeds) | Secondary discovery | `PUBLISHER_RSS_ENABLED` | `src/lib/publisher-rss.ts`, `publishers.ts` |
| GDELT DOC 2.0 | Extra discovery | `GDELT_ENABLED`; **skipped on Vercel** | `src/lib/gdelt.ts` |
| Vultr NEWS_API | Article store CRUD | `NEWS_API_URL`, `NEWS_API_SECRET` | `src/lib/remote-catalog.ts`, `scripts/news-api-server.ts` |
| Mistral | Only LLM | `MISTRAL_API_KEY`, `MISTRAL_MODEL` | `src/lib/ai.ts` |

**Not present:** NewsAPI.org, GNews, OpenAI, Anthropic, Gemini SDKs.  
**Documented but unused:** `BRAVE_SEARCH_API_KEY`, `NEWS_COUNTRY`, `NEWS_LANG`.

Orchestrator: `discoverStories()` in `src/lib/discovery.ts`.

---

## 2. Ingestion crons / jobs

| Job | Schedule | Current behavior |
|-----|----------|------------------|
| Vercel `/api/cron` | `*/10 * * * *` | Keeper cleanup + repair only — **does not call `ingestNews`** |
| Vercel `/api/repair` | `*/15 * * * *` | Keep-mode cleanup |
| GitHub Actions `.github/workflows/ingest.yml` | `*/15` | POSTs `/api/cron` (keeper refresh only) |
| Vultr `yutoday-ingest.timer` | every 10m | Unit files remain; ops note: **timer stopped** on VPS |
| `scripts/ingest.ts` / `ingest-loop.ts` | manual / local | Calls `ingestNews` → **no-op under keep mode** |
| `NEWSROOM_LOCAL` + instrumentation | local Node | Would loop ingest; short-circuited by keep mode |

Manual: `POST /api/ingest` still exists but publishes nothing while keep mode is on.

---

## 3. Database article schema

Postgres (`deploy/vultr/schema.sql`):

- `articles` — slug unique, source_url unique, status `draft|published|withdrawn`, visibility `public|on_demand`
- Children: `article_sections`, `article_takeaways`, `article_faq`, `article_tags`, `article_keywords`

TypeScript: `Article` in `src/lib/types.ts`.

**No V2 tables yet** (clusters, pipeline status, budgets) — to be added without touching keeper rows.

---

## 4. Source storage layers

Priority in `store.ts`:

1. Remote NEWS_API → Vultr Postgres  
2. Direct `DATABASE_URL`  
3. Vercel Blob (`articles/{slug}.json`, `catalog.json`)  
4. Local `content/articles/*.json` (~1500+ legacy files) + `/tmp` on Vercel  
5. Views: `data/views.json`

Dual-write: `saveArticle` writes local JSON even when remote PG is source of truth — **redundant raw JSON**.

---

## 5. Duplicate detection (existing)

`src/lib/dedupe.ts`:

- `canonicalizeUrl`, `normalizeHeadline`, `titleTokens`
- `isNearDuplicateTitle` (Jaccard ≥0.72 / shared-token rules)
- `isNearDuplicateStory` (URL, slug base, shared image, title)
- `collapseNearDuplicates`

Also: `storyAlreadyCovered` / `articleExistsBySource` in `store.ts`; optional Mistral clustering in `clusterNewsItems` (`ai.ts`); PG unique on `source_url`.

**Gap for V2:** No durable event `cluster_id` across sources; no explicit “same event → one article” store.

---

## 6. AI calls

**Only Mistral** via `completeMistral()` → `https://api.mistral.ai/v1/chat/completions`.

| Call | On Vercel |
|------|-----------|
| `classifyNewsItems` | No (keyword fallback) |
| `clusterNewsItems` | Limited / often skipped |
| `extractFacts` | No |
| `writeArticleFromNews` | Yes if key set |

---

## 7. Research / generation / repair

Legacy path: discover → cluster → enrich/scrape → classify → quality gates → `extractFacts` → `writeArticleFromNews` → `saveArticle` → IndexNow.

Research-ish: HTML scrape + optional `r.jina.ai` proxy (`source-article.ts`). Hard-coded `repairKnownBriefing` for thin keepers. Cron repair forces keeper quality boosts (`cleanup-keep.ts`).

---

## 8. Quality scoring (existing)

**No numeric 0–100 score.** Heuristics only:

- `hasEnoughSourceText`, `isShallowBriefing`, `isCelebrityGossip`, `isNonNewsContent` (`story-quality.ts`)
- `draftIsPublishable` (`ai.ts`)
- `isThinArticle` (`source-article.ts`)

---

## 9. Category detection

Taxonomy in `src/lib/categories.ts`: world, politics, business, technology, science, health, sports, entertainment, climate.

Hint from feeds + `inferCategoryFallback` keywords + optional Mistral. Sports URL override in `normalizeArticle`.

**Known failure mode (pre-cleanup):** court/crime misfiled as technology — addressed for keepers; V2 must sanity-check.

---

## 10. Country / region detection

`src/lib/regions.ts` + `inferRegion` heuristics; Google RSS `gl`/`ceid`; GDELT country.

**Weakness:** often influenced by feed desk / publisher geography — V2 must classify by **event location**, not publisher HQ.

---

## 11. Image handling

`thumbnail.ts`, `media.ts`, `/api/media` proxy, cover SVG fallbacks, `dropRepeatedThumbs`. Hotlinked source images common.

---

## 12. Publishing endpoints

| Endpoint | Auth | Keep-mode |
|----------|------|-----------|
| `/api/ingest` | `CRON_SECRET` | No-op publish |
| `/api/cron` | cron / secret | Cleanup+repair |
| `/api/repair` | secret | Cleanup |
| `/api/cleanup` | secret | Withdraw non-keepers |
| NEWS_API `POST /v1/articles` | Bearer | Upsert (used by repairs) |
| NEWS_API `POST /v1/withdraw-except` | Bearer | Keeper purge helper |

---

## 13. Sitemaps

- `/sitemap.xml` — `listSearchableArticles()` → keepers only under keep mode  
- `/news-sitemap.xml` — explicit keeper filter  
- `/image-sitemap.xml`  
- `robots.ts` allows `/news/`

---

## 14. Keeper protection

- `KEEP_NEWS_SLUGS` (~67) + `KEEP_MODE = true` in `keep-slugs.generated.ts`
- Middleware: non-keepers → **404 + noindex**
- `getArticle` / feeds / sitemaps filter keepers
- Cleanup withdraws non-keepers remotely

---

## 15. Cost / expensive paths

Paid: **Mistral** (rewrite/classify/facts).  
Heavy free: mass RSS, GDELT, HTML scrape, jina reader, IndexNow pings.

Vercel already shrinks discovery; full Vultr ingest would burn cost if keep mode disabled.

---

## 16. Unnecessary raw JSON

- `content/articles/*.json` legacy  
- Blob mirror when NEWS_API unset  
- Dual-write on every save  
- Growth backup/drafts under `growth/gsc/` (offline only)

---

## 17. Accidental mass-publish restart risks

| Risk | Severity |
|------|----------|
| Set `KEEP_MODE = false` while Vultr timer / ingest routes live | **Critical** |
| Re-enable `yutoday-ingest.timer` after flipping keep mode | **Critical** |
| `fulfillSearchQuery` / search desk can publish **without keep check** (up to 2 on-demand) | **High** — must fix for V2 compatibility |
| `/api/repair` with keep off restores demoted archive | High |
| Docs/skills still say “run ingest” | Medium (operator error) |

---

## 18. Implications for V2

1. Reuse discovery (RSS) as cheap input; do **not** call old `ingestNews` for V2 publishing.  
2. Add durable clustering, importance, source tiers, facts gate, quality score, rate limit, review queue.  
3. Default `V2_DRY_RUN=true`, `V2_AUTO_PUBLISH=false`.  
4. Hard DB/publishing-layer daily cap ≤20.  
5. Patch search-desk so it cannot bypass keep / V2 gates.  
6. Keepers: match → HOLD for review; never auto-overwrite.

**Do not activate production publishing from this audit.**
