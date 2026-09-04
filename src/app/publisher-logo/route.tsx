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
          background: "#111111",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 380,
            height: 380,
            background: "#c8102e",
            borderRadius: 999,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
            fontSize: 210,
            fontWeight: 800,
            border: "14px solid #ffffff",
          }}
        >
          Y
          <div
            style={{
              width: 160,
              height: 16,
              background: "#f4d35e",
              borderRadius: 8,
              marginTop: 8,
            }}
          />
        </div>
      </div>
    ),
    {
      width: 512,
      height: 512,
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    },
  );
}
