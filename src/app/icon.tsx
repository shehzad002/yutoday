import { ImageResponse } from "next/og";
import { OgBrandMark } from "@/lib/logo-og";

/** Google requires favicons that are a multiple of 48px. */
export const size = { width: 48, height: 48 };
export const contentType = "image/png";

export default function Icon() {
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
        <OgBrandMark size={48} />
      </div>
    ),
    size,
  );
}
