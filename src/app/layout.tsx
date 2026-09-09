import type { Metadata, Viewport } from "next";
import { Roboto } from "next/font/google";
import Script from "next/script";
import { SiteShell } from "@/components/SiteShell";
import { defaultOgImageUrl, faviconUrl, publisherLogoUrl } from "@/lib/brand-images";
import { JsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, SITE_STAFF, SITE_TAGLINE, getSiteUrl } from "@/lib/site";
import "./globals.css";

const GA_MEASUREMENT_ID = "G-CY2WH9H1DM";

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
});

const siteUrl = getSiteUrl();

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f0f" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `Latest news today | ${SITE_NAME}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "news",
    "breaking news",
    "live news",
    "world news",
    "YuToday",
    "yutoday.com",
    "latest news",
    "video news",
  ],
  authors: [{ name: SITE_STAFF, url: `${siteUrl}/about` }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "news",
  icons: {
    icon: [
      { url: faviconUrl("/icon"), type: "image/png", sizes: "48x48" },
      { url: faviconUrl("/icons/icon-192"), type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: faviconUrl("/apple-icon"), type: "image/png", sizes: "180x180" }],
    shortcut: [faviconUrl("/icon")],
  },
  manifest: "/manifest.webmanifest",
  alternates: {
    canonical: siteUrl,
    types: {
      "application/rss+xml": `${siteUrl}/feed.xml`,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: SITE_NAME,
    title: `Latest news today | ${SITE_NAME}`,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: defaultOgImageUrl(),
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — Watch the latest news`,
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `Latest news today | ${SITE_NAME}`,
    description: SITE_DESCRIPTION,
    images: [defaultOgImageUrl()],
  },
  other: {
    "msapplication-TileImage": publisherLogoUrl(),
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${roboto.variable} h-full antialiased`}>
      <head>
        <meta name="google-adsense-account" content="ca-pub-2675431647979265" />
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2675431647979265"
          crossOrigin="anonymous"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('yn-theme');if(t==='dark')document.documentElement.classList.add('dark');else document.documentElement.classList.remove('dark');}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-full">
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
          `}
        </Script>
        <JsonLd data={websiteJsonLd()} />
        <JsonLd data={organizationJsonLd()} />
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
