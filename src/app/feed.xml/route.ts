import { articleImageUrl } from "@/lib/brand-images";
import { getSiteUrl } from "@/lib/site";
import { ensureArticles, listPublicArticles } from "@/lib/store";
import { postedAt } from "@/lib/utils";

export const dynamic = "force-dynamic";

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export async function GET() {
  await ensureArticles();
  const site = getSiteUrl();
  const items = listPublicArticles()
    .slice(0, 80)
    .map((article) => {
      const link = `${site}/news/${article.slug}`;
      const image = articleImageUrl(article.slug);
      return `    <item>
      <title>${escapeXml(article.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${new Date(postedAt(article)).toUTCString()}</pubDate>
      <description>${escapeXml(article.metaDescription)}</description>
      <category>${escapeXml(article.category)}</category>
      <enclosure url="${image}" type="image/jpeg" />
      <media:content url="${image}" medium="image" type="image/jpeg" width="1200" height="630" />
      <media:thumbnail url="${image}" width="1200" height="630" />
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:media="http://search.yahoo.com/mrss/"
     xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>YuToday — Latest news today</title>
    <link>${site}</link>
    <atom:link href="${site}/feed.xml" rel="self" type="application/rss+xml" />
    <description>Latest news today and breaking briefings from YuToday.</description>
    <language>en-us</language>
    <ttl>15</ttl>
    <category>News</category>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=60, must-revalidate",
    },
  });
}
