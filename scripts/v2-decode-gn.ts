import { readFileSync } from "fs";

function tryDecode(id: string) {
  const variants = [id, id.replace(/-/g, "+").replace(/_/g, "/")];
  for (const v of variants) {
    for (const pad of ["", "=", "==", "==="]) {
      try {
        const buf = Buffer.from(v + pad, "base64");
        const text = buf.toString("latin1");
        const m = text.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^\x00-\x1f"<>\s]*/);
        if (m) return m[0];
        // also look for www.
        const w = text.match(/www\.[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^\x00-\x1f"<>\s]*/);
        if (w) return "https://" + w[0];
      } catch {
        /* continue */
      }
    }
  }
  return "";
}

const c = JSON.parse(readFileSync("growth/v2/dry-run/hold/c_01f646ddbbb95ac7.json", "utf8"));
for (const s of c.sources) {
  const id = s.url.split("/articles/")[1]?.split("?")[0] || "";
  console.log(s.name, tryDecode(id)?.slice(0, 100) || "FAIL", "idlen", id.length);
}
