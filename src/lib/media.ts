function unwrapBraveImage(url: string) {
  const marker = "/g:ce/";
  const index = url.indexOf(marker);
  if (index === -1) return url.replaceAll("&amp;", "&");

  const payload = url.slice(index + marker.length).replace(/\//g, "");
  try {
    const padded = payload + "=".repeat((4 - (payload.length % 4)) % 4);
    const decoded = Buffer.from(padded, "base64url").toString("utf8");
    if (decoded.startsWith("http")) {
      return decoded.replaceAll("&amp;", "&").replaceAll("&#038;", "&");
    }
  } catch {
    return url;
  }
  return url;
}

function decodeImageUrl(url: string) {
  return url
    .replaceAll("&amp;", "&")
    .replaceAll("&#038;", "&")
    .replaceAll("&#x2F;", "/")
    .replaceAll("\\u003d", "=")
    .replace(/^\/\//, "https://");
}

function upscaleGooglePhoto(url: string) {
  if (!/googleusercontent\.com/i.test(url)) return url;
  return url.replace(/=s0-w\d+(-rw)?/i, "=s0-w1200$1").replace(/=w(16|24|32|48|64|96)(?:-|$)/, "=w1200");
}

function isJunkThumbnail(url: string) {
  if (!/^https?:\/\//i.test(url)) return true;
  if (/\.(svg|ico|gif)(\?|$)/i.test(url)) return true;
  if (
    /news\.google\.com|gstatic\.com|encrypted-tbn|faviconv2|ggpht\.com|play-lh\.googleusercontent|google\.com\/s2\/favicons|google\.com\/images\/branding|gnews\/logo|publisher.?logo|news_pub_icon|favicon|sprite|1x1|pixel|emoji|avatar|\/70x70\/|\/16x16\/|\/24x24\/|\/32x32\/|\/48x48\//i.test(
      url,
    )
  ) {
    return true;
  }
  if (/lh3\.googleusercontent\.com|lh\d+\.googleusercontent\.com/i.test(url)) return true;
  if (
    /facebook\.com\/tr|doubleclick|googletagmanager|yahoo_default_logo|gravatar\.com|placeholder|default[-_]image|default[-_]og|og[-_]default|site-icon|apple-touch|wordmark|globenewswire|notified\.com|gnw[-_]?logo|newswire/i.test(
      url,
    )
  ) {
    return true;
  }
  if (/[-_/]logo(?:[-_.s]|\.(?:png|jpe?g|gif|svg|webp)|$)/i.test(url)) return true;
  if (/logo\.(?:png|jpe?g|gif|svg|webp)/i.test(url)) return true;
  if (/https?:\/\/[^/\s]+%[0-9a-f]{2}/i.test(url)) return true;
  return false;
}

export function clearThumbnail(src?: string, original?: string) {
  const candidate = decodeImageUrl((original || src || "").trim());
  if (!candidate) return "";
  const unwrapped = unwrapBraveImage(candidate);
  let cleaned = unwrapped;
  try {
    const parsed = new URL(unwrapped);
    if (parsed.hostname.includes("guim.co.uk")) {
      parsed.searchParams.delete("overlay-base64");
      parsed.searchParams.delete("overlay-align");
      parsed.searchParams.delete("overlay-width");
      cleaned = parsed.toString();
    }
  } catch {
    return "";
  }
  if (isJunkThumbnail(cleaned)) return "";
  return upscaleGooglePhoto(cleaned);
}

export function mediaSrc(url: string) {
  if (!url) return "";
  if (url.startsWith("/")) return url;
  return `/api/media?u=${encodeURIComponent(url)}`;
}
