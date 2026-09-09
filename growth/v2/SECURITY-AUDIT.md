# YuToday V2 — security audit

**Date:** 2026-09-07  
**Scope:** Publishing/admin surfaces, secrets exposure, V2 publish path, accidental mass-publish vectors.

---

## Summary

**No evidence that V2 can publish publicly in current defaults.** Several **legacy** admin routes remain and must stay secret-gated. Search-desk mass publish path is gated. Overall: **acceptable for dry-run**, with residual risks if `KEEP_MODE` or secrets are mishandled.

---

## Publishing / admin endpoints

| Route | Auth | Risk |
|-------|------|------|
| `/api/ingest` | `CRON_SECRET` Bearer/query | Can call `ingestNews` — **no-op while KEEP_MODE** |
| `/api/cron` | `CRON_SECRET` | Keeper cleanup/repair; does not mass ingest |
| `/api/repair` | `CRON_SECRET` | Keep-mode cleanup |
| `/api/cleanup` | `CRON_SECRET` | Cleanup |
| `/api/suggest` | none (read-only search suggest) | Low |
| `/api/latest` | none (read) | Low |
| `/api/views` | none | Low |
| `/api/media` | none | Review image proxy abuse separately |

**Finding:** Query-string `?secret=` auth on cron/ingest is weaker than header-only Bearer (secret may land in logs/referrers). Prefer header-only before activation.

---

## V2 publish path

- `publishV2Article` returns early when `V2_DRY_RUN≠false` or `V2_AUTO_PUBLISH≠true`.
- Even with both flipped, **`saveArticle` is not wired** (`publish_wiring_disabled_until_authorization`).
- Dry-run confirmed `published: 0` and repeated `publish_blocked:DRY_RUN=true`.

---

## Accidental mass-publish vectors

| Vector | Status |
|--------|--------|
| `KEEP_MODE=true` short-circuit in `ingestNews` | Active |
| Vultr `yutoday-ingest.timer` | Must remain stopped (ops) |
| Vercel cron | Does not call ingest publish |
| `fulfillSearchQuery` | Blocked if keep mode **or** V2 auto-publish off |
| Local `ingest-loop` / `NEWSROOM_LOCAL` | Keep-mode no-op |

**Residual risk:** Flipping `KEEP_MODE` to `false` while Vultr timer/API secrets are live could restart volume publishing **outside** V2. Treat KEEP_MODE + timer as a paired ops lock.

---

## Secrets

- `MISTRAL_API_KEY`, `NEWS_API_SECRET`, `CRON_SECRET`, `DATABASE_URL` — server-side only; no `NEXT_PUBLIC_*` AI/DB secrets found in V2 modules.
- Dry-run used a pulled env file (`.env.v2.tmp`) covered by `.gitignore` `.env*` — do not commit.

---

## Client / debug exposure

- V2 artifacts under `growth/v2/dry-run/` are **repo filesystem**, not public HTTP.
- No public V2 admin UI yet (review queue is filesystem statuses).

---

## Fail-closed

| Failure | Behavior |
|---------|----------|
| Research scrape fail | HOLD |
| AI fail → desk compile | May still draft (see content audit — **too permissive**) |
| Validation fail | REJECTED/HOLD, not publish |
| Dry-run / auto-off | Never public |

**Gap:** Desk-compile fallback can produce junk that previously scored READY. Treat as security-of-quality issue: fail closed should prefer HOLD over chrome-laden desk compile until sanitization is proven.

---

## Recommendations before activation

1. Require Bearer-only cron auth (drop query secret).
2. Make desk-compile **HOLD** by default (`V2_ALLOW_DESK_COMPILE=false`).
3. Keep `publish` unwired until PASS audit + human auth.
4. Never disable `KEEP_MODE` as a shortcut to “test publishing.”
