import { getCategory } from "./categories";
import type { FeedArticle } from "./types";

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

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrapTitle(title: string, maxChars = 26, maxLines = 3) {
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

export function coverSrc(
  article: Pick<FeedArticle, "title" | "category" | "region">,
  options?: { plain?: boolean },
) {
  const params = new URLSearchParams({
    t: article.title.slice(0, 140),
    c: article.category || "world",
  });
  if (article.region) params.set("r", article.region);
  if (options?.plain) params.set("plain", "1");
  return `/cover?${params.toString()}`;
}

export function buildCoverSvg(
  title: string,
  categorySlug = "world",
  options?: { plain?: boolean },
) {
  const category = getCategory(categorySlug);
  const [accent, base] = PALETTES[categorySlug] || PALETTES.world;
  const plain = Boolean(options?.plain);
  const lines = plain ? [] : wrapTitle(title || "YuToday briefing");
  const lineSvg = lines
    .map((line, index) => {
      const y = 318 + index * 58;
      return `<text x="72" y="${y}" fill="#ffffff" font-size="48" font-family="Arial, Helvetica, sans-serif" font-weight="800">${escapeXml(line)}</text>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${accent}"/>
      <stop offset="1" stop-color="${base}"/>
    </linearGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#bg)"/>
  <rect x="0" y="0" width="16" height="720" fill="#ff0000"/>
  <rect x="72" y="64" width="72" height="72" rx="16" fill="#ff0000"/>
  <path d="M98 86v28l24-14-24-14z" fill="#ffffff"/>
  <text x="164" y="112" fill="#ffffff" font-size="36" font-family="Arial, Helvetica, sans-serif" font-weight="800">YUTODAY</text>
  <text x="72" y="214" fill="#ffd0d0" font-size="22" font-family="Arial, Helvetica, sans-serif" font-weight="700" letter-spacing="4">${escapeXml((category?.label || "News").toUpperCase())}</text>
  ${lineSvg}
  ${
    plain
      ? `<circle cx="980" cy="390" r="110" fill="#ffffff" fill-opacity="0.12"/><path d="M955 340v100l90-50-90-50z" fill="#ffffff" fill-opacity="0.9"/>`
      : `<text x="72" y="656" fill="#ffffff" fill-opacity="0.7" font-size="22" font-family="Arial, Helvetica, sans-serif">Original briefing</text>`
  }
</svg>`;
}
