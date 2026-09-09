import { getCategory } from "./categories";
import type { FeedArticle } from "./types";

type Palette = {
  deep: string;
  mid: string;
  accent: string;
  light: string;
  tileA: string;
  tileB: string;
};

const PALETTES: Record<string, Palette> = {
  world: { deep: "#06101c", mid: "#153a68", accent: "#e2c07a", light: "#9cccff", tileA: "#10243c", tileB: "#0a1828" },
  politics: { deep: "#18080c", mid: "#5a1c2a", accent: "#e2c07a", light: "#ffb0bc", tileA: "#2c141c", tileB: "#1a0a10" },
  business: { deep: "#140e06", mid: "#4a3418", accent: "#f0c46a", light: "#ffe7b0", tileA: "#2a2010", tileB: "#18140a" },
  technology: { deep: "#021014", mid: "#0e4a52", accent: "#2ff0e4", light: "#b8fff8", tileA: "#0a2e34", tileB: "#061c20" },
  science: { deep: "#07101c", mid: "#1a3e60", accent: "#7eb6ff", light: "#d0e8ff", tileA: "#102438", tileB: "#0a1828" },
  health: { deep: "#06140f", mid: "#185038", accent: "#3ef0a4", light: "#c4ffde", tileA: "#103024", tileB: "#0a1c14" },
  sports: { deep: "#160804", mid: "#4a2410", accent: "#ff8c2a", light: "#ffd4a8", tileA: "#2c180c", tileB: "#180c06" },
  entertainment: { deep: "#120816", mid: "#3a1c5c", accent: "#e8b0ff", light: "#f8dcff", tileA: "#241434", tileB: "#140818" },
  climate: { deep: "#06140a", mid: "#1e442c", accent: "#8fe07a", light: "#d8f8c8", tileA: "#143024", tileB: "#0a1c12" },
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
    v: "7",
  });
  if (article.region) params.set("r", article.region);
  return `/cover?${params.toString()}`;
}

function poly(points: Array<[number, number]>, fill: string, opacity = 1) {
  return `<polygon points="${points.map((point) => point.join(",")).join(" ")}" fill="${fill}" opacity="${opacity}"/>`;
}

/** ox,oy = nearest (front) corner of the box on the floor. Up is −y. */
function isoBox(
  ox: number,
  oy: number,
  tw: number,
  td: number,
  h: number,
  top: string,
  left: string,
  right: string,
  opacity = 1,
) {
  const front: [number, number] = [ox, oy];
  const rgt: [number, number] = [ox + tw, oy - tw * 0.5];
  const back: [number, number] = [ox + tw - td, oy - tw * 0.5 - td * 0.5];
  const lft: [number, number] = [ox - td, oy - td * 0.5];
  const lift = (point: [number, number]): [number, number] => [point[0], point[1] - h];
  const tf = lift(front);
  const tr = lift(rgt);
  const tb = lift(back);
  const tl = lift(lft);
  return `<g opacity="${opacity}">
    ${poly([tl, tb, tr, tf], top)}
    ${poly([tf, tr, rgt, front], right)}
    ${poly([tf, tl, lft, front], left)}
  </g>`;
}

function perspectiveFloor(palette: Palette) {
  const rows: string[] = [];
  const vanishingX = 980;
  const vanishingY = 250;
  for (let row = 0; row < 11; row += 1) {
    const t0 = 0.22 + row * 0.07;
    const t1 = t0 + 0.07;
    const y0 = vanishingY + (720 - vanishingY) * t0;
    const y1 = vanishingY + (720 - vanishingY) * t1;
    const half0 = 90 + 980 * t0;
    const half1 = 90 + 980 * t1;
    const cols = 10;
    for (let col = 0; col < cols; col += 1) {
      const u0 = col / cols;
      const u1 = (col + 1) / cols;
      const x0l = vanishingX - half0 + half0 * 2 * u0;
      const x0r = vanishingX - half0 + half0 * 2 * u1;
      const x1l = vanishingX - half1 + half1 * 2 * u0;
      const x1r = vanishingX - half1 + half1 * 2 * u1;
      const fill = (row + col) % 2 === 0 ? palette.tileA : palette.tileB;
      rows.push(poly(
        [
          [x0l, y0],
          [x0r, y0],
          [x1r, y1],
          [x1l, y1],
        ],
        fill,
        0.92,
      ));
    }
  }
  return `<g>${rows.join("")}</g>`;
}

function glow(cx: number, cy: number, rx: number, ry: number, color: string, opacity: number) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}" opacity="${opacity}" filter="url(#bloom)"/>`;
}

function hero(category: string, palette: Palette) {
  const { accent, light, deep, mid } = palette;

  switch (category) {
    case "technology":
      return `
        ${glow(980, 500, 280, 90, accent, 0.34)}
        ${isoBox(980, 600, 300, 230, 42, "#1a6870", deep, "#0e3c42")}
        ${isoBox(996, 548, 230, 176, 86, "#2a8a92", "#0a343a", "#14a0a8")}
        ${isoBox(1012, 498, 168, 128, 32, accent, "#0e4c52", "#34c8c0")}
        ${[0, 1, 2, 3]
          .flatMap((row) =>
            [0, 1, 2, 3].map((col) => {
              const x = 1032 + col * 30 - row * 24;
              const y = 486 - col * 15 - row * 12;
              return isoBox(x, y, 18, 18, 12, light, "#0c4048", accent);
            }),
          )
          .join("")}
        ${isoBox(1220, 470, 40, 40, 150, light, mid, accent)}
        ${isoBox(860, 520, 52, 44, 110, accent, deep, "#2aa8a0")}
        ${isoBox(900, 430, 46, 38, 64, light, mid, accent)}
        ${glow(1016, 410, 80, 30, light, 0.4)}`;
    case "sports":
      return `
        ${glow(1000, 520, 250, 80, accent, 0.36)}
        ${isoBox(1000, 610, 280, 210, 44, "#6a3418", deep, "#3a1c0c")}
        <g>
          <ellipse cx="1048" cy="430" rx="118" ry="30" fill="#000" opacity="0.38"/>
          <circle cx="1048" cy="318" r="118" fill="${accent}"/>
          <ellipse cx="1008" cy="278" rx="40" ry="24" fill="${light}" opacity="0.42"/>
          <path d="M956 318c32-64 152-64 184 0" fill="none" stroke="${deep}" stroke-width="9"/>
          <path d="M960 274c46 16 126 16 172 0" fill="none" stroke="${deep}" stroke-width="7"/>
          <path d="M968 364c40 24 116 24 156 0" fill="none" stroke="${deep}" stroke-width="7"/>
        </g>
        ${isoBox(1228, 520, 48, 40, 128, light, mid, accent)}`;
    case "business":
      return `
        ${glow(1040, 530, 260, 80, accent, 0.28)}
        ${isoBox(1040, 618, 320, 220, 36, "#5a4420", deep, "#2a2210")}
        ${isoBox(920, 548, 60, 60, 78, "#d4a84c", "#5a4018", "#e0b56a")}
        ${isoBox(1008, 516, 60, 60, 142, light, "#6a4c1c", accent)}
        ${isoBox(1096, 484, 60, 60, 208, "#fff3c4", "#8a6824", "#f0d080")}
        ${isoBox(1184, 516, 60, 60, 164, light, "#6a4c1c", accent)}
        ${isoBox(1272, 558, 60, 60, 98, "#d4a84c", "#5a4018", "#e0b56a")}`;
    case "science":
      return `
        ${glow(1040, 430, 240, 100, light, 0.32)}
        ${isoBox(1040, 610, 270, 200, 38, "#245070", deep, "#102438")}
        <g fill="none" stroke="${accent}" stroke-width="11">
          <ellipse cx="1048" cy="360" rx="158" ry="52" transform="rotate(-22 1048 360)"/>
          <ellipse cx="1048" cy="360" rx="158" ry="52" transform="rotate(28 1048 360)"/>
          <ellipse cx="1048" cy="360" rx="62" ry="158"/>
        </g>
        <circle cx="1048" cy="360" r="30" fill="${light}"/>
        ${isoBox(1236, 540, 44, 40, 90, light, mid, accent)}`;
    case "world":
      return `
        ${glow(1040, 460, 250, 90, light, 0.28)}
        ${isoBox(1040, 618, 280, 210, 40, "#245070", deep, "#102038")}
        <ellipse cx="1056" cy="430" rx="128" ry="26" fill="#000" opacity="0.35"/>
        <circle cx="1056" cy="318" r="126" fill="${accent}"/>
        <circle cx="1056" cy="318" r="126" fill="none" stroke="${light}" stroke-width="6" opacity="0.5"/>
        <ellipse cx="1056" cy="318" rx="48" ry="126" fill="none" stroke="${deep}" stroke-width="7"/>
        <ellipse cx="1056" cy="318" rx="126" ry="44" fill="none" stroke="${deep}" stroke-width="7"/>
        <path d="M930 318h252M1056 192v252" stroke="${deep}" stroke-width="6"/>`;
    case "health":
      return `
        ${glow(1040, 480, 230, 80, accent, 0.3)}
        ${isoBox(1040, 610, 260, 200, 38, "#247050", deep, "#123428")}
        ${isoBox(1020, 510, 170, 140, 40, accent, "#0c3024", "#3cbc84")}
        ${isoBox(1060, 464, 40, 40, 122, light, mid, accent)}
        ${isoBox(998, 444, 120, 40, 40, light, mid, accent)}`;
    case "climate":
      return `
        ${glow(1020, 520, 250, 80, accent, 0.28)}
        ${isoBox(1020, 618, 280, 210, 34, "#2a5838", deep, "#143020")}
        <ellipse cx="1048" cy="430" rx="118" ry="24" fill="#000" opacity="0.32"/>
        <path d="M1048 168c76 52 104 130 30 236-16-66-52-94-88-104 40 8 74-32 58-132z" fill="${accent}"/>
        <path d="M1048 204c34 30 46 66 16 126" fill="none" stroke="${deep}" stroke-width="9"/>
        ${isoBox(1228, 540, 52, 44, 96, light, mid, accent)}`;
    case "entertainment":
      return `
        ${glow(1040, 470, 240, 90, accent, 0.32)}
        ${isoBox(1040, 610, 270, 200, 38, "#4a2870", deep, "#241038")}
        <polygon points="900,230 1188,380 900,530" fill="${accent}"/>
        <polygon points="900,230 1008,380 900,530" fill="${light}" opacity="0.34"/>
        ${isoBox(888, 470, 48, 48, 48, deep, "#1a0c28", "#3a1c5c")}`;
    case "politics":
      return `
        ${glow(1040, 520, 250, 80, accent, 0.24)}
        ${isoBox(1040, 622, 300, 210, 32, "#6a3a28", deep, "#2a1418")}
        ${isoBox(930, 540, 48, 48, 164, accent, "#4a1824", "#c9a056")}
        ${isoBox(1020, 516, 48, 48, 208, light, "#5a2030", accent)}
        ${isoBox(1110, 516, 48, 48, 208, light, "#5a2030", accent)}
        ${isoBox(1200, 540, 48, 48, 164, accent, "#4a1824", "#c9a056")}
        ${isoBox(1020, 312, 220, 76, 32, light, "#8a6824", accent)}`;
    default:
      return isoBox(1040, 580, 240, 190, 90, light, mid, accent);
  }
}

export function buildCoverSvg(title: string, categorySlug = "world") {
  const category = getCategory(categorySlug);
  const palette = PALETTES[categorySlug] || PALETTES.world;
  const { deep, mid, accent, light } = palette;
  const lines = wrapTitle(title || "YuToday briefing");
  const startY = lines.length === 1 ? 128 : lines.length === 2 ? 108 : 92;
  const lineSvg = lines
    .map((line, index) => {
      const y = startY + index * 50;
      return `<text x="36" y="${y}" fill="#f8f4ec" font-size="38" font-family="Georgia, 'Times New Roman', serif" font-weight="700">${escapeXml(line)}</text>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0.18" y2="1">
      <stop offset="0" stop-color="${mid}"/>
      <stop offset="0.48" stop-color="${deep}"/>
      <stop offset="1" stop-color="#010203"/>
    </linearGradient>
    <radialGradient id="sun" cx="84%" cy="6%" r="48%">
      <stop offset="0" stop-color="${light}" stop-opacity="0.62"/>
      <stop offset="1" stop-color="${light}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.14"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0.2"/>
    </linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${light}"/>
      <stop offset="1" stop-color="${accent}"/>
    </linearGradient>
    <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/>
      <stop offset="0.55" stop-color="#000" stop-opacity="0.15"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.55"/>
    </linearGradient>
    <filter id="bloom">
      <feGaussianBlur stdDeviation="16"/>
    </filter>
    <filter id="grain">
      <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer>
        <feFuncA type="table" tableValues="0 0.11"/>
      </feComponentTransfer>
    </filter>
  </defs>

  <rect width="1280" height="720" fill="url(#sky)"/>
  <rect width="1280" height="720" fill="url(#sun)"/>
  ${glow(1080, 40, 280, 130, light, 0.26)}

  ${perspectiveFloor(palette)}
  <rect y="250" width="1280" height="470" fill="url(#fog)"/>

  ${hero(categorySlug, palette)}

  <g>
    <rect x="64" y="348" width="596" height="236" rx="10" fill="#000" opacity="0.4"/>
    ${poly([[644, 332], [666, 352], [666, 588], [644, 568]], accent, 0.35)}
    ${poly([[48, 352], [70, 332], [644, 332], [622, 352]], light, 0.22)}
    <rect x="48" y="332" width="596" height="236" rx="10" fill="#0b0e12" opacity="0.78"/>
    <rect x="48" y="332" width="596" height="236" rx="10" fill="url(#glass)"/>
    <rect x="48" y="332" width="8" height="236" fill="url(#edge)"/>
    <text x="84" y="378" fill="${accent}" font-size="16" font-family="Arial, Helvetica, sans-serif" font-weight="800" letter-spacing="4.5">${escapeXml((category?.label || "News").toUpperCase())}</text>
    <g transform="translate(48 332)">
      ${lineSvg}
    </g>
  </g>

  <rect x="56" y="44" width="92" height="7" rx="3" fill="${accent}"/>
  <text x="56" y="86" fill="#f4efe6" font-size="22" font-family="Arial, Helvetica, sans-serif" font-weight="800" letter-spacing="6">YUTODAY</text>
  <rect width="1280" height="720" filter="url(#grain)"/>
</svg>`;
}
