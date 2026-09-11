import { articleImageUrl } from "@/lib/brand-images";
import { SITE_NAME, getSiteUrl } from "@/lib/site";
import { ensureArticles, listPublicArticles } from "@/lib/store";
import { postedAt } from "@/lib/utils";

export const dynamic = "force-dynamic";

function escapeXml(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function emptySitemap() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
</urlset>`;
}

export async function GET() {
  try {
    await ensureArticles();
    const site = getSiteUrl();
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    const items = [...listPublicArticles()]
      .filter((article) => {
        const stamp = new Date(postedAt(article)).getTime();
        return Number.isFinite(stamp) && stamp >= cutoff;
      })
      .sort((a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime())
      .slice(0, 1000)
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
  } catch (error) {
    console.error("[news-sitemap]", error);
    return new Response(emptySitemap(), {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  }
}
