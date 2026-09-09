/** Business Insider–style mark for ImageResponse — black square, white YU. */
export function OgBrandMark({ size }: { size: number }) {
  const letter = Math.round(size * 0.34);
  return (
    <div
      style={{
        width: size,
        height: size,
        background: "#000000",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#ffffff",
        fontSize: letter,
        fontWeight: 900,
        fontFamily:
          "Helvetica Neue, Helvetica, Arial Black, Arial, sans-serif",
        letterSpacing: Math.max(1, Math.round(size * 0.02)),
        lineHeight: 1,
      }}
    >
      YU
    </div>
  );
}
