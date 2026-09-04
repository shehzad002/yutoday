import { ImageResponse } from "next/og";

export const runtime = "nodejs";

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#c8102e",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 999,
          color: "white",
          fontSize: 108,
          fontWeight: 800,
          border: "8px solid #ffffff",
        }}
      >
        Y
      </div>
    ),
    {
      width: 192,
      height: 192,
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    },
  );
}
