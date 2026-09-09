import { articleImageUrl } from "@/lib/brand-images";
import { isKeptNewsSlug, keepModeEnabled } from "@/lib/keep-pages";
import { SITE_NAME, getSiteUrl } from "@/lib/site";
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
  // Keep-mode: list keeper stories for Google. Otherwise: freshest two days.
  const cutoff = Date.now() - 48 * 60 * 60 * 1000;
  const items = [...listPublicArticles()]
    .filter((article) => {
      if (keepModeEnabled()) return isKeptNewsSlug(article.slug);
      return new Date(postedAt(article)).getTime() >= cutoff;
    })
    .sort((a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime())
    .map((article) => {
      const lastmod = article.updatedAt || postedAt(article);
      const image = articleImageUrl(article.slug);
      return `  <url>
    <loc>${site}/news/${article.slug}</loc>
    <lastmod>${lastmod}</lastmod>
    <news:news>
      <news:publication>
        <news:name>${SITE_NAME}</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${postedAt(article)}</news:publication_date>
      <news:title>${escapeXml(article.title)}</news:title>
    </news:news>
    <image:image>
      <image:loc>${image}</image:loc>
      <image:title>${escapeXml(article.title)}</image:title>
    </image:image>
  </url>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${items}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=60, must-revalidate",
    },
  });
}
