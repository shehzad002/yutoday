import { ImageResponse } from "next/og";
import { OgBrandMark } from "@/lib/logo-og";

export const runtime = "nodejs";

/** Raster publisher logo for Google NewsArticle / Organization schema (min 112×112). */
export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#ffffff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <OgBrandMark size={380} />
      </div>
    ),
    {
      width: 512,
      height: 512,
      headers: {
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    },
  );
}
