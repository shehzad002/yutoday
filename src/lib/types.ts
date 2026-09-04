export type StoryVideo = {
  provider: "youtube" | "vimeo";
  id: string;
  url: string;
};

export type ArticleSection = {
  heading: string;
  body: string;
};

export type ArticleFaq = {
  question: string;
  answer: string;
};

export type Article = {
  id: string;
  slug: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  excerpt: string;
  lead: string;
  sections: ArticleSection[];
  keyTakeaways: string[];
  faq: ArticleFaq[];
  whatNext: string;
  category: string;
  region: string;
  tags: string[];
  keywords: string[];
  thumbnail: string;
  images: string[];
  video?: StoryVideo;
  sourceUrl: string;
  sourceName: string;
  publishedAt: string;
  updatedAt: string;
  readTimeMinutes: number;
  views: number;
  isDemo?: boolean;
  onDemand?: boolean;
  writtenBy: "ai" | "desk";
};

export type FeedArticle = Pick<
  Article,
  | "slug"
  | "title"
  | "excerpt"
  | "category"
  | "region"
  | "thumbnail"
  | "publishedAt"
  | "updatedAt"
  | "views"
  | "readTimeMinutes"
>;

export type NewsDiscoverySource = "google-rss" | "publisher-rss" | "gdelt";

export type DiscoveredNewsItem = {
  title: string;
  url: string;
  description?: string;
  extra_snippets?: string[];
  sourceName?: string;
  publishedAt?: string;
  thumbnail?: {
    src?: string;
    original?: string;
  };
  images?: string[];
  video?: StoryVideo;
  discovery: NewsDiscoverySource;
  country?: string;
  categoryHint?: string;
  facts?: string[];
  age?: string;
  page_age?: string;
};
