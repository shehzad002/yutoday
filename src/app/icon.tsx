import { ImageResponse } from "next/og";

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
          background: "#c8102e",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 999,
          color: "white",
          fontSize: 26,
          fontWeight: 800,
          border: "2px solid #ffffff",
        }}
      >
        Y
      </div>
    ),
    size,
  );
}
