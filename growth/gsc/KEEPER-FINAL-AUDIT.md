# Keeper final audit — excellence phase

**Date:** 2026-09-07  
**Site:** https://yutoday.com  
**Rule:** No further deletes; no slug/`publishedAt` changes; publishing remains stopped.

## Summary counts

| Metric | Count |
|--------|------:|
| Total keeper URLs (live catalog) | **67** |
| HTTP 200 (visitors) | **67** |
| HTTP 200 (Googlebot sample) | **67** (keepers); non-keepers **404 + noindex** |
| Indexable (no noindex meta on keepers) | **67** |
| Sitemap (`sitemap.xml` news locs) | **67** (all keepers; 0 extras) |
| News sitemap | **67** |
| Articles content-improved this phase | **33** |
| Articles left unchanged (audit class NONE) | **34** |
| Major rewrites (audit MAJOR) | **9** |
| Medium improvements | **8** |
| Light improvements | **16** |
| Titles changed (improved set) | **33** |
| Categories corrected | **6** |
| Broken internal body links fixed | **0** (none found in bodies) |
| Related-feed keep filter + keep-list sync | **Yes** |
| Articles with research/source upgrades | **33** |
| Relevant internal links added | **8** pairs |

## What was done (in order)

1. **Backup** — `growth/gsc/backup-2026-09-07/` (article JSON + catalog + meta CSV).
2. **Read-only audit** — `growth/gsc/KEEPER-AUDIT.md` + `KEEPER-AUDIT.json` (GSC clicks/impr/CTR/position, word count, quality score, LIGHT/MEDIUM/MAJOR/NONE).
3. **Researched improvements** for every LIGHT / MEDIUM / MAJOR keeper — drafts in `growth/gsc/improved-drafts/`, posted to Vultr `/v1/articles` with slug + `publishedAt` preserved; `updatedAt` only on real edits.
4. **Tech SEO** — all 67 keepers: HTTP 200, self-referencing canonical, description present, OG title present, Article/NewsArticle JSON-LD present, sitemap + news-sitemap exact match.
5. **Middleware** — keep list regenerated from live 67; ghost non-catalog slug now **404 + noindex** for users and Googlebot.
6. **Related stories** — remote related feed filtered to keepers only.
7. **Template scan** — common AI boilerplate phrases largely cleared from improved set; one “readers should” line removed from DStv piece.
8. **Publishing** — still stopped (ingest short-circuit / no mass publish).

## Category corrections

| Slug | Old → New |
|------|-----------|
| `mg-developer-founder-faces-multiple-lawsuits-over-project-funding-t` | world → **business** |
| `dstv-unveils-new-packages-sports-channels-september-update` | technology → **entertainment** |
| `rep-james-walkinshaw-on-what-usps-whistleblower-told-house-committee` | world → **politics** |
| `my-mother-in-law-has-a-bizarre-belief-about-underwear-it-s-really-st` | world → **entertainment** |
| `how-openai-limited-the-probe-of-its-bots-hack-of-hugging-face` | politics → **technology** |
| `rockaqua-p1-pool-robot-ifa-2026-launch` | business → **technology** |

## Technical SEO checklist (all 67)

| Check | Result |
|-------|--------|
| HTTP 200 visitors | Pass |
| HTTP 200 Googlebot | Pass (sampled + middleware parity) |
| Non-keeper 404 + noindex | Pass |
| Canonical self-ref | Pass (67/67) |
| Unique titles | Pass (per-page titles present) |
| Meta description | Pass (67/67 have description) |
| NewsArticle/Article JSON-LD | Pass (67/67) |
| OG title | Pass |
| Sitemap = keepers only | Pass |
| News sitemap = keepers only | Pass |
| robots.txt allows `/news/` | Pass |
| Keep middleware accidental noindex on keepers | None found |

## Broken links

See `growth/gsc/BROKEN-INTERNAL-LINKS.md`.

- Article bodies: **no** YuToday links to deleted pages.
- Sidebar related: keep-filtered after deploy.
- No mass redirects of deleted URLs to homepage.

## Quality consistency

Improved articles were rewritten to remove:

- “Why this story matters” / generic watching filler  
- Lead duplicated as first section  
- Headline dumps / source paste  
- “Stay tuned” / empty forward-looking filler  

**34 NONE-class keepers** were intentionally left alone (high audit score / high-click conservatism, e.g. Scotch College). They were still included in HTTP/canonical/sitemap/related technical checks.

## Remaining quality concerns (do not mass-touch)

1. **NONE keepers** may still have light template residue if not individually flagged — only reopen if GSC or a specific complaint warrants it.
2. **Dual Clancy URLs** (`jury-deliberations-...` + `lindsay-clancy-trial-mistrial-update`) — both keepers; mistrial piece links to deliberations; do not merge/redirect.
3. **Dual Dyson URLs** — launch + privacy/price keepers; launch now links to privacy piece; do not collapse.
4. **Images** — rely on source thumbnails; some third-party CDN assets may hotlink-fail intermittently (monitor, don’t mass-replace).
5. **New publishing system** — not started (per brief). Keep mass ingest off.

## Artifacts

| File | Role |
|------|------|
| `growth/gsc/backup-2026-09-07/` | Pre-edit export |
| `growth/gsc/KEEPER-AUDIT.md` | Per-URL audit table |
| `growth/gsc/improved-drafts/` | 33 researched rewrites |
| `growth/gsc/KEEPER-IMPROVE-PROGRESS.md` | Running log |
| `growth/gsc/BROKEN-INTERNAL-LINKS.md` | Link report |
| `growth/gsc/TECH-SEO-SWEEP.json` | Live HTML SEO metrics |
| `growth/gsc/keeper-slugs-live.json` | Canonical 67 slugs |
| `src/lib/keep-slugs.generated.ts` | Deployed keep set |

## Stop line

**67 keepers are researched/improved where required, technically clean, and indexable. Do not restart publishing. Do not mass-edit further without a new brief.**
