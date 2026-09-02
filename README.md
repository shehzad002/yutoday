# YuToday

Live news site for [yutoday.com](https://yutoday.com). Original briefings from the United States, Canada, Europe, Asia, Australia, and Africa.

## SEO

- Unique title, description, and canonical on every story
- `NewsArticle`, FAQ, and breadcrumb JSON-LD
- `/sitemap.xml` and Google News `/news-sitemap.xml`
- `/robots.txt` and `/feed.xml`
- Stories are stored as JSON in `content/articles/` and stay in the sitemap

Submit both sitemaps in [Google Search Console](https://search.google.com/search-console) after the domain is live.

## Setup

```bash
cp .env.example .env.local
```

Set `BRAVE_SEARCH_API_KEY`, `MISTRAL_API_KEY`, `SITE_URL=https://yutoday.com`, and `CRON_SECRET`.

```bash
npm install
npm run dev
```

## Publish

```bash
npm run ingest
```

Local `next start` also ingests every 5 minutes. On Vercel Hobby, cron can run once per day. Upgrade to Pro for a 5-minute desk. Local `npm start` still ingests every 5 minutes.
