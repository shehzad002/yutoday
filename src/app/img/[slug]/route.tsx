import { ImageResponse } from "next/og";
import { articleImageUrl, fetchRemoteImage } from "@/lib/brand-images";
import { clearThumbnail } from "@/lib/media";
import { OgCard } from "@/lib/og-card";
import { getArticle } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

async function brandedPng(title: string, category: string) {
  return new ImageResponse(<OgCard title={title} categorySlug={category} />, {
    width: 1200,
    height: 630,
    headers: {
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}

export async function GET(_request: Request, { params }: Params) {
  const { slug: raw } = await params;
  const slug = decodeURIComponent(raw).replace(/\.(jpe?g|png|webp)$/i, "");
  const article = await getArticle(slug);

  if (!article) {
    return new Response("Not found", { status: 404 });
  }

  const remote = clearThumbnail(article.thumbnail);
  if (remote) {
    const image = await fetchRemoteImage(remote);
    if (image) {
      return new Response(image.body, {
        headers: {
          "Content-Type": image.contentType,
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
          "X-YuToday-Image": "remote",
          "X-YuToday-Canonical": articleImageUrl(article.slug),
        },
      });
    }
  }

  return brandedPng(article.title, article.category || "world");
}
