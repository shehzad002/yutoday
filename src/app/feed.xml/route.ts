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
    .slice(0, 50)
    .map(
      (article) => `    <item>
      <title>${escapeXml(article.title)}</title>
      <link>${site}/news/${article.slug}</link>
      <guid>${site}/news/${article.slug}</guid>
      <pubDate>${new Date(postedAt(article)).toUTCString()}</pubDate>
      <description>${escapeXml(article.metaDescription)}</description>
      <category>${escapeXml(article.category)}</category>
    </item>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>YuToday</title>
    <link>${site}</link>
    <description>Latest video news from YuToday.</description>
    <language>en-us</language>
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
