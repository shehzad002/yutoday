export type Category = {
  slug: string;
  label: string;
  description: string;
  queries: string[];
  seoTitle: string;
};

export const CATEGORIES: Category[] = [
  {
    slug: "world",
    label: "World",
    description: "International breaking news, diplomacy, and global stories.",
    queries: ["breaking world news today", "international news today"],
    seoTitle: "World News Today — Live International Headlines",
  },
  {
    slug: "politics",
    label: "Politics",
    description: "Elections, government, policy, and political analysis.",
    queries: ["politics news today", "government election news"],
    seoTitle: "Politics News — Elections, Policy, and Government",
  },
  {
    slug: "business",
    label: "Business",
    description: "Markets, companies, economy, and money news.",
    queries: ["business news today", "stock market economy news"],
    seoTitle: "Business News — Markets, Economy, and Companies",
  },
  {
    slug: "technology",
    label: "Technology",
    description: "Gadgets, software, and the companies building them.",
    queries: ["technology news today", "software gadgets news"],
    seoTitle: "Technology News — Apps, Gadgets, and Innovation",
  },
  {
    slug: "science",
    label: "Science",
    description: "Research breakthroughs, space, and discoveries.",
    queries: ["science news today", "space research breakthroughs"],
    seoTitle: "Science News — Research, Space, and Discoveries",
  },
  {
    slug: "health",
    label: "Health",
    description: "Medicine, public health, and wellness reporting.",
    queries: ["health news today", "medical research public health"],
    seoTitle: "Health News — Medicine, Research, and Wellness",
  },
  {
    slug: "sports",
    label: "Sports",
    description: "Scores, transfers, and the biggest games.",
    queries: ["sports news today", "football basketball sports headlines"],
    seoTitle: "Sports News — Scores, Games, and Headlines",
  },
  {
    slug: "entertainment",
    label: "Entertainment",
    description: "Film, music, TV, and celebrity news.",
    queries: ["entertainment news today", "movies music celebrity news"],
    seoTitle: "Entertainment News — Movies, Music, and TV",
  },
  {
    slug: "climate",
    label: "Climate",
    description: "Climate, energy, and environmental reporting.",
    queries: ["climate change news today", "environment energy news"],
    seoTitle: "Climate News — Environment, Energy, and Weather",
  },
];

export function getCategory(slug: string) {
  return CATEGORIES.find((category) => category.slug === slug);
}

export function isCategorySlug(value: string) {
  return CATEGORIES.some((category) => category.slug === value);
}
