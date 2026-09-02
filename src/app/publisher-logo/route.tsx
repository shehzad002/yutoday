import { ImageResponse } from "next/og";

export const runtime = "nodejs";

/** Raster publisher logo for Google NewsArticle / Organization schema (min 112×112). */
export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#0f0f0f",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 360,
            height: 360,
            background: "#ff0000",
            borderRadius: 80,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
            fontSize: 200,
            fontWeight: 800,
          }}
        >
          ▶
        </div>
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
