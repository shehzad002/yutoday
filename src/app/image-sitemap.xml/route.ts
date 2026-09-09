import { articleImageUrl, publisherLogoUrl } from "@/lib/brand-images";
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
  const items = [...listPublicArticles()]
    .sort((a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime())
    .map((article) => {
      const lastmod = article.updatedAt || postedAt(article);
      return `  <url>
    <loc>${site}/news/${article.slug}</loc>
    <lastmod>${lastmod}</lastmod>
    <image:image>
      <image:loc>${articleImageUrl(article.slug)}</image:loc>
      <image:title>${escapeXml(article.title)}</image:title>
      <image:caption>${escapeXml(article.metaDescription || article.title)}</image:caption>
    </image:image>
  </url>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${site}/</loc>
    <image:image>
      <image:loc>${publisherLogoUrl()}</image:loc>
      <image:title>YuToday</image:title>
      <image:caption>YuToday publisher logo</image:caption>
    </image:image>
  </url>
${items}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=60, must-revalidate",
    },
  });
}
