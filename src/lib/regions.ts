export type Region = {
  slug: string;
  label: string;
  country: string;
  queries: string[];
  description: string;
};

export const REGIONS: Region[] = [
  {
    slug: "united-states",
    label: "United States",
    country: "US",
    queries: ["breaking news", "latest news United States"],
    description: "Live headlines from across the United States.",
  },
  {
    slug: "canada",
    label: "Canada",
    country: "CA",
    queries: ["breaking news Canada", "latest news Canada"],
    description: "Live headlines from Canada.",
  },
  {
    slug: "europe",
    label: "Europe",
    country: "GB",
    queries: ["breaking news Europe", "latest news Europe UK Germany France"],
    description: "Live headlines from the UK and Europe.",
  },
  {
    slug: "asia",
    label: "Asia",
    country: "JP",
    queries: ["breaking news Asia India Japan Korea", "latest news Asia"],
    description: "Live headlines from across Asia.",
  },
  {
    slug: "australia",
    label: "Australia",
    country: "AU",
    queries: ["breaking news Australia", "latest news Australia"],
    description: "Live headlines from Australia and Oceania.",
  },
  {
    slug: "africa",
    label: "Africa",
    country: "ZA",
    queries: ["breaking news Africa South Africa Nigeria Kenya", "latest news Africa"],
    description: "Live headlines from across Africa.",
  },
];

export function regionFromCountry(country: string) {
  const code = country.toUpperCase();
  if (code === "US") return "united-states";
  if (code === "CA") return "canada";
  if (["GB", "DE", "FR", "IE", "IT", "ES", "NL", "BE", "CH", "AT", "PL", "SE", "NO", "DK"].includes(code)) {
    return "europe";
  }
  if (["JP", "IN", "KR", "ID", "HK", "SG", "CN", "TW", "PH", "MY", "TH", "VN", "PK", "BD"].includes(code)) {
    return "asia";
  }
  if (["AU", "NZ"].includes(code)) return "australia";
  if (["ZA", "NG", "KE", "GH", "EG", "ET", "MA", "TZ", "UG"].includes(code)) return "africa";
  return inferRegion(country);
}

/** Extra country desks rotated through Google News / GDELT. */
export const REGION_EXTRA: { country: string; query: string; region: string }[] = [
  { country: "DE", query: "breaking news", region: "europe" },
  { country: "FR", query: "breaking news", region: "europe" },
  { country: "IN", query: "breaking news", region: "asia" },
  { country: "KR", query: "breaking news", region: "asia" },
  { country: "ID", query: "breaking news", region: "asia" },
  { country: "HK", query: "breaking news", region: "asia" },
  { country: "NZ", query: "breaking news", region: "australia" },
  { country: "ZA", query: "breaking news Nigeria Kenya Ghana", region: "africa" },
  { country: "US", query: "breaking news Africa Ethiopia Egypt Morocco", region: "africa" },
];

export function getRegion(slug: string) {
  return REGIONS.find((region) => region.slug === slug);
}

export function inferRegion(text: string) {
  const value = text.toLowerCase();
  if (/\b(canada|canadian|ottawa|toronto|trudeau|quebec|ontario)\b/.test(value)) {
    return "canada";
  }
  if (
    /\b(europe|european|eu |london|paris|berlin|uk |britain|germany|france|italy|spain|brussels)\b/.test(
      value,
    )
  ) {
    return "europe";
  }
  if (
    /\b(asia|asian|china|chinese|japan|india|korea|singapore|indonesia|philippines|taiwan|hong kong)\b/.test(
      value,
    )
  ) {
    return "asia";
  }
  if (/\b(australia|australian|sydney|melbourne|zealand|oceania)\b/.test(value)) {
    return "australia";
  }
  if (
    /\b(africa|african|nigeria|kenya|ghana|egypt|south africa|ethiopia|morocco)\b/.test(value)
  ) {
    return "africa";
  }
  return "united-states";
}
