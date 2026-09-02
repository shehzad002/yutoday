import { ImageResponse } from "next/og";
import { fetchRemoteImage } from "@/lib/brand-images";
import { clearThumbnail } from "@/lib/media";
import { OgCard } from "@/lib/og-card";
import { ensureArticles, getArticle } from "@/lib/store";

export const runtime = "nodejs";
export const alt = "YuToday news briefing";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await ensureArticles();
  const article = await getArticle(slug);
  if (!article) {
    return new ImageResponse(<OgCard title="YuToday briefing" />, size);
  }

  const remote = clearThumbnail(article.thumbnail);
  if (remote) {
    const image = await fetchRemoteImage(remote);
    if (image) {
      const bytes = Buffer.from(image.body);
      const dataUrl = `data:${image.contentType};base64,${bytes.toString("base64")}`;
      return new ImageResponse(
        (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              background: "#0f0f0f",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dataUrl}
              alt=""
              width={1200}
              height={630}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                display: "flex",
                flexDirection: "column",
                gap: 12,
                padding: 40,
                background:
                  "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.85) 70%)",
                color: "white",
                fontFamily: "Arial, Helvetica, sans-serif",
              }}
            >
              <div style={{ fontSize: 22, fontWeight: 800, color: "#ff8a8a" }}>YUTODAY</div>
              <div style={{ fontSize: 40, fontWeight: 900, lineHeight: 1.15, maxWidth: 1040 }}>
                {article.title.length > 100
                  ? `${article.title.slice(0, 99).trimEnd()}…`
                  : article.title}
              </div>
            </div>
          </div>
        ),
        size,
      );
    }
  }

  return new ImageResponse(
    <OgCard title={article.title} categorySlug={article.category || "world"} />,
    size,
  );
}
