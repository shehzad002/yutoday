import { ImageResponse } from "next/og";
import { OgBrandMark } from "@/lib/logo-og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#f4f0e6",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <OgBrandMark size={148} />
      </div>
    ),
    size,
  );
}
