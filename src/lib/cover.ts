import { getCategory } from "./categories";
import type { FeedArticle } from "./types";

const PALETTES: Record<string, [string, string, string]> = {
  world: ["#0b1f3a", "#16365c", "#c9a46a"],
  politics: ["#2a0f14", "#4a1a22", "#d4b483"],
  business: ["#16120c", "#2c2418", "#c4a574"],
  technology: ["#0c1a1c", "#163033", "#8ec8c3"],
  science: ["#0d1728", "#1a2e4a", "#9bb6d4"],
  health: ["#102018", "#1d3a2c", "#9dccb0"],
  sports: ["#1c120c", "#3a2418", "#e0a36a"],
  entertainment: ["#1a1024", "#2d1a40", "#d4b4e8"],
  climate: ["#101c14", "#1c3324", "#a3c99a"],
};

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrapTitle(title: string, maxChars = 24, maxLines = 3) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        const rest = words.slice(index).join(" ");
        lines.push(rest.length > maxChars ? `${rest.slice(0, maxChars - 1).trimEnd()}…` : rest);
        return lines.slice(0, maxLines);
      }
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

export function coverSrc(article: Pick<FeedArticle, "title" | "category" | "region">) {
  const params = new URLSearchParams({
    t: article.title.slice(0, 140),
    c: article.category || "world",
    v: "4",
  });
  if (article.region) params.set("r", article.region);
  return `/cover?${params.toString()}`;
}

export function buildCoverSvg(title: string, categorySlug = "world") {
  const category = getCategory(categorySlug);
  const [deep, mid, accent] = PALETTES[categorySlug] || PALETTES.world;
  const lines = wrapTitle(title || "YuToday briefing");
  const startY = lines.length === 1 ? 548 : lines.length === 2 ? 518 : 492;
  const lineSvg = lines
    .map((line, index) => {
      const y = startY + index * 56;
      return `<text x="72" y="${y}" fill="#f6f1e8" font-size="44" font-family="Georgia, 'Times New Roman', serif" font-weight="700">${escapeXml(line)}</text>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${mid}"/>
      <stop offset="1" stop-color="${deep}"/>
    </linearGradient>
    <radialGradient id="glow" cx="78%" cy="18%" r="46%">
      <stop offset="0" stop-color="${accent}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${deep}" stop-opacity="0"/>
      <stop offset="1" stop-color="#050505" stop-opacity="0.78"/>
    </linearGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#bg)"/>
  <rect width="1280" height="720" fill="url(#glow)"/>
  <rect x="72" y="88" width="120" height="3" fill="${accent}"/>
  <text x="72" y="132" fill="${accent}" font-size="18" font-family="Arial, Helvetica, sans-serif" font-weight="700" letter-spacing="5">YUTODAY</text>
  <text x="72" y="448" fill="#e8d9b8" font-size="18" font-family="Arial, Helvetica, sans-serif" font-weight="700" letter-spacing="4">${escapeXml((category?.label || "News").toUpperCase())}</text>
  <rect width="1280" height="300" y="420" fill="url(#scrim)"/>
  ${lineSvg}
</svg>`;
}
