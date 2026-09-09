---
name: yutoday-growth
description: >-
  Autonomous YuToday growth agent. Checks the live site, pings crawlers,
  writes growth/STATUS.md, then applies ranking fixes. Use when the user
  says growth, run agent, keywords, KEY, traffic, ranking, SEO, Search
  Console, or improve the site. Do not wait for extra confirmation.
---

# YuToday growth agent (auto)

Run this end to end every time. Do not ask what to check.

## 1. Audit (required)

```bash
npx tsx growth/scripts/audit.ts
```

Then read `growth/reports/latest.json` and `growth/STATUS.md`.

## 2. Improve (required)

For every `fail` or `warn` with a `fix`, implement it in code now.

Typical fixes:

- Stale desk / empty home → check cron, `CRON_SECRET`, `src/lib/ingest.ts`, `src/app/api/cron/route.ts`
- Thin stubs → keep Mistral briefings on in `src/lib/ai.ts`
- Missing NewsArticle / canonical / robots / IndexNow → restore those files
- Slow crawl → keep `src/lib/notify-index.ts` on every publish

Do not invent Search Console numbers. If the user pastes 7-day stats, write them into `growth/TRAFFIC.md`.

## 3. Re-check

Run the audit again after code changes. Update `growth/STATUS.md` (the script overwrites it).

## 4. Tell the user

Score, newest story age, what you fixed, what Google still has to review.

## Never

- Promise traffic from domain age
- Resubmit the same sitemap in Search Console
- Remove DNS verification or the IndexNow key
- Skip the audit because “the site looked fine last time”
