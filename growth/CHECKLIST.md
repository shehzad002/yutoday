# Monitor checklist

Run when the user says “check growth”, “keywords”, or “traffic”.

## Live site

- [ ] https://yutoday.com loads and shows more than one story
- [ ] https://yutoday.com/latest has today’s dates
- [ ] https://yutoday.com/news-sitemap.xml returns XML
- [ ] https://yutoday.com/robots.txt lists both sitemaps
- [ ] https://yutoday.com/a8f3c91e4b2d70c6e15a9f4d8b3c27e1.txt returns the key
- [ ] `/privacy` `/terms` `/about` `/contact` `/editorial-policy` still linked in the footer

## Google

- [ ] Search Console sitemaps: no errors
- [ ] Publisher Center URL still Verified
- [ ] Do not resubmit sitemap unless it failed

## Command

```bash
npx tsx growth/scripts/site-health.ts
```
