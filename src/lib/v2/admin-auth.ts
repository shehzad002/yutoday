import { timingSafeEqual } from "crypto";

/**
 * The review queue can publish to a live site, so it is only reachable with the
 * admin secret. When no secret is configured the queue stays shut rather than
 * opening to anyone who finds the URL.
 */
export function adminSecret(): string {
  return process.env.ADMIN_SECRET || "";
}

export function adminSessionValid(candidate: string | undefined): boolean {
  const secret = adminSecret();
  if (!secret || !candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
