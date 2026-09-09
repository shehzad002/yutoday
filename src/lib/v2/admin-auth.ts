import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { get, put } from "@vercel/blob";

export const ADMIN_SESSION_COOKIE = "yt_admin_session";
const CREDENTIALS_BLOB = "admin/credentials.json";

export type AdminCredentials = {
  username: string;
  passwordHash: string;
  updatedAt: string;
};

function signingSecret(): string {
  return process.env.ADMIN_SECRET || "";
}

export function hashPassword(password: string, salt?: string): string {
  const s = salt || randomBytes(16).toString("hex");
  return `${s}:${scryptSync(password, s, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  try {
    const candidate = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, "hex");
    if (candidate.length !== expected.length) return false;
    return timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

async function streamToText(stream: ReadableStream<Uint8Array> | null): Promise<string> {
  if (!stream) return "";
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function readAdminCredentials(): Promise<AdminCredentials | null> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const result = await get(CREDENTIALS_BLOB, { access: "private", useCache: false });
      if (result?.statusCode === 200 && result.stream) {
        const parsed = JSON.parse(await streamToText(result.stream)) as AdminCredentials;
        if (parsed.username && parsed.passwordHash) return parsed;
      }
    } catch {
      /* fall through to env */
    }
  }

  const username = process.env.ADMIN_USERNAME || "";
  const passwordHash = process.env.ADMIN_PASSWORD_HASH || "";
  if (username && passwordHash) {
    return { username, passwordHash, updatedAt: "" };
  }
  return null;
}

export async function verifyAdminLogin(username: string, password: string): Promise<boolean> {
  const creds = await readAdminCredentials();
  if (!creds) return false;
  if (username.trim() !== creds.username) return false;
  return verifyPassword(password, creds.passwordHash);
}

export function createSessionToken(username: string): string | null {
  const secret = signingSecret();
  if (!secret) return null;
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const payload = `${username}:${exp}`;
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}:${sig}`;
}

export function adminSessionValid(token: string | undefined): boolean {
  if (!token) return false;
  const secret = signingSecret();
  if (!secret) return false;
  const parts = token.split(":");
  if (parts.length !== 3) return false;
  const [username, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!username || !Number.isFinite(exp) || exp < Date.now()) return false;
  const expected = createHmac("sha256", secret).update(`${username}:${expStr}`).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function adminUsernameFromSession(token: string | undefined): string | null {
  if (!adminSessionValid(token)) return null;
  return token!.split(":")[0] || null;
}

export async function changeAdminPassword(
  username: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return { ok: false, error: "password_change_requires_blob" };
  }
  const creds = await readAdminCredentials();
  if (!creds || creds.username !== username) return { ok: false, error: "invalid" };
  if (!verifyPassword(currentPassword, creds.passwordHash)) {
    return { ok: false, error: "wrong_password" };
  }
  if (newPassword.length < 8) return { ok: false, error: "too_short" };

  const updated: AdminCredentials = {
    username: creds.username,
    passwordHash: hashPassword(newPassword),
    updatedAt: new Date().toISOString(),
  };
  await put(CREDENTIALS_BLOB, JSON.stringify(updated), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
  return { ok: true };
}

export function adminSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  };
}
