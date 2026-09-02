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

export function clearThumbnail(src?: string, original?: string) {
  const candidate = (original || src || "").trim();
  if (!candidate) return "";
  const unwrapped = unwrapBraveImage(candidate);
  try {
    const parsed = new URL(unwrapped);
    if (parsed.hostname.includes("guim.co.uk")) {
      parsed.searchParams.delete("overlay-base64");
      parsed.searchParams.delete("overlay-align");
      parsed.searchParams.delete("overlay-width");
      return parsed.toString();
    }
  } catch {
    return unwrapped;
  }
  return unwrapped;
}

export function mediaSrc(url: string) {
  if (!url) return "";
  if (url.startsWith("/")) return url;
  return `/api/media?u=${encodeURIComponent(url)}`;
}
