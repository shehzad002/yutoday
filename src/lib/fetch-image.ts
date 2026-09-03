import { request as httpsRequest } from "node:https";

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

const failedUntil = new Map<string, number>();

function rememberFailure(key: string) {
  failedUntil.set(key, Date.now() + 15 * 60_000);
  if (failedUntil.size > 400) {
    const now = Date.now();
    for (const [item, until] of failedUntil) {
      if (until < now) failedUntil.delete(item);
    }
  }
}

function rewriteImageUrl(input: URL) {
  if (input.hostname === "i.guim.co.uk") {
    const match = input.pathname.match(
      /^\/img\/media\/([a-f0-9]+)\/(\d+_\d+_\d+_\d+)\/(?:master\/)?([^/]+)$/i,
    );
    if (match) {
      return new URL(`https://media.guim.co.uk/${match[1]}/${match[2]}/${match[3]}`);
    }
  }
  return input;
}

function refererFor(target: URL) {
  const host = target.hostname;
  if (/googleusercontent\.com$/i.test(host)) return "https://news.google.com/";
  if (/guim\.co\.uk$/i.test(host)) return "https://www.theguardian.com/";
  if (/europesays\.com$/i.test(host)) return "https://www.europesays.com/";
  if (/investing\.com$/i.test(host)) return "https://www.investing.com/";
  return `${target.origin}/`;
}

function needsHttp1(host: string) {
  return /europesays\.com|investing\.com|bandt\.com\.au|mumbrella\.com\.au/i.test(host);
}

function fetchViaHttp1(target: URL, headers: Record<string, string>) {
  return new Promise<{ status: number; type: string; body: Buffer }>((resolve, reject) => {
    const req = httpsRequest(
      target,
      {
        headers,
        timeout: 3500,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(chunk as Buffer));
        res.on("end", () =>
          resolve({
            status: res.statusCode || 0,
            type: (res.headers["content-type"] || "").split(";")[0].trim().toLowerCase(),
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.end();
  });
}

function usable(type: string, bytes: number) {
  const isImage = type.startsWith("image/") || type === "application/octet-stream" || type === "";
  return isImage && bytes >= 2500;
}

export async function fetchUpstreamImage(rawUrl: string): Promise<{
  body: ArrayBuffer;
  contentType: string;
} | null> {
  const until = failedUntil.get(rawUrl);
  if (until && until > Date.now()) return null;

  let target: URL;
  try {
    target = rewriteImageUrl(new URL(rawUrl));
  } catch {
    return null;
  }
  if (target.protocol !== "https:" && target.protocol !== "http:") return null;

  const headers = {
    Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
    Referer: refererFor(target),
    "User-Agent": BROWSER_UA,
  };

  try {
    if (!needsHttp1(target.hostname)) {
      const upstream = await fetch(target, {
        headers,
        cache: "force-cache",
        signal: AbortSignal.timeout(3500),
      });
      if (upstream.ok) {
        const type = (upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
        const body = await upstream.arrayBuffer();
        if (usable(type, body.byteLength)) {
          return { body, contentType: type || "image/jpeg" };
        }
      }
    }

    const fallback = await fetchViaHttp1(target, headers);
    if (fallback.status >= 200 && fallback.status < 300 && usable(fallback.type, fallback.body.byteLength)) {
      return {
        body: fallback.body.buffer.slice(
          fallback.body.byteOffset,
          fallback.body.byteOffset + fallback.body.byteLength,
        ) as ArrayBuffer,
        contentType: fallback.type || "image/jpeg",
      };
    }
  } catch {
    rememberFailure(rawUrl);
    return null;
  }

  rememberFailure(rawUrl);
  return null;
}
