import { getSiteUrl } from "@/lib/site";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/latest",
          "/news/",
          "/category/",
          "/region/",
          "/img/",
          "/icon",
          "/apple-icon",
          "/opengraph-image",
          "/publisher-logo",
          "/news-sitemap.xml",
          "/feed.xml",
        ],
        disallow: ["/api/", "/search"],
      },
      {
        userAgent: "Googlebot",
        allow: [
          "/",
          "/latest",
          "/news/",
          "/category/",
          "/region/",
          "/img/",
          "/icon",
          "/apple-icon",
          "/opengraph-image",
          "/publisher-logo",
          "/news-sitemap.xml",
          "/feed.xml",
        ],
        disallow: ["/api/", "/search"],
      },
      {
        userAgent: "Googlebot-Image",
        allow: ["/", "/img/", "/icon", "/apple-icon", "/opengraph-image", "/publisher-logo"],
      },
      {
        userAgent: "Googlebot-News",
        allow: ["/", "/news/", "/latest", "/news-sitemap.xml", "/img/"],
      },
    ],
    sitemap: [`${site}/sitemap.xml`, `${site}/news-sitemap.xml`, `${site}/image-sitemap.xml`],
  };
}
