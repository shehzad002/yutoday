import { getCategory } from "./categories";

const PALETTES: Record<string, [string, string]> = {
  world: ["#1d4ed8", "#0b1220"],
  politics: ["#b91c1c", "#1a0a0a"],
  business: ["#b45309", "#1a1208"],
  technology: ["#0f766e", "#081412"],
  science: ["#1d4ed8", "#0b1020"],
  health: ["#047857", "#081410"],
  sports: ["#c2410c", "#1a0d08"],
  entertainment: ["#6d28d9", "#12081c"],
  climate: ["#15803d", "#08140c"],
};

export function OgCard({
  title,
  categorySlug = "world",
}: {
  title: string;
  categorySlug?: string;
}) {
  const category = getCategory(categorySlug);
  const [accent, base] = PALETTES[categorySlug] || PALETTES.world;
  const headline = title.length > 110 ? `${title.slice(0, 109).trimEnd()}…` : title;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: `linear-gradient(135deg, ${accent} 0%, ${base} 100%)`,
        padding: 64,
        color: "white",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <div
          style={{
            width: 64,
            height: 64,
            background: "#c8102e",
            borderRadius: 999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 34,
            fontWeight: 800,
            border: "3px solid #ffffff",
          }}
        >
          Y
        </div>
        <div style={{ fontSize: 34, fontWeight: 800 }}>YUTODAY</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div
          style={{
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: 4,
            color: "#ffd0d0",
          }}
        >
          {(category?.label || "News").toUpperCase()}
        </div>
        <div style={{ fontSize: 54, fontWeight: 900, lineHeight: 1.15, maxWidth: 1040 }}>
          {headline}
        </div>
      </div>
      <div style={{ fontSize: 22, color: "rgba(255,255,255,0.75)" }}>Original briefing · yutoday.com</div>
    </div>
  );
}
