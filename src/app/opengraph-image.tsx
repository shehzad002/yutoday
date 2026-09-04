import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const runtime = "nodejs";
export const alt = `${SITE_NAME} — Watch the latest news`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #1a1a1a 0%, #0f0f0f 55%, #2a0000 100%)",
          padding: 64,
          color: "white",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              background: "#c8102e",
              borderRadius: 999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 40,
              fontWeight: 800,
              border: "3px solid #ffffff",
            }}
          >
            Y
          </div>
          <div style={{ fontSize: 42, fontWeight: 800, letterSpacing: 1 }}>{SITE_NAME}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 64, fontWeight: 900, lineHeight: 1.1, maxWidth: 980 }}>
            Watch the latest news
          </div>
          <div style={{ fontSize: 28, color: "#cccccc", maxWidth: 900 }}>{SITE_TAGLINE}</div>
        </div>
        <div style={{ fontSize: 24, color: "#ff8a8a", fontWeight: 700 }}>yutoday.com</div>
      </div>
    ),
    size,
  );
}
