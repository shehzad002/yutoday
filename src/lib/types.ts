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
  sourceUrl: string;
  sourceName: string;
  publishedAt: string;
  updatedAt: string;
  readTimeMinutes: number;
  views: number;
  isDemo?: boolean;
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

export type BraveNewsResult = {
  title: string;
  url: string;
  description?: string;
  age?: string;
  page_age?: string;
  extra_snippets?: string[];
  thumbnail?: {
    src?: string;
    original?: string;
  };
  meta_url?: {
    hostname?: string;
    favicon?: string;
  };
  profile?: {
    name?: string;
    url?: string;
  };
};
