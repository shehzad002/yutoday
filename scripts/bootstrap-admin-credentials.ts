/**
 * One-time: write admin credentials to private Blob (password change in /admin/settings).
 * Usage: ADMIN_USERNAME=shezu02 ADMIN_PASSWORD='…' npx tsx scripts/bootstrap-admin-credentials.ts
 */
import { hashPassword, readAdminCredentials, type AdminCredentials } from "../src/lib/v2/admin-auth";
import { put } from "@vercel/blob";

async function main() {
  const username = process.env.ADMIN_USERNAME || "";
  const password = process.env.ADMIN_PASSWORD || "";
  if (!username || !password) {
    console.error("Set ADMIN_USERNAME and ADMIN_PASSWORD");
    process.exit(1);
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error("Set BLOB_READ_WRITE_TOKEN");
    process.exit(1);
  }

  const existing = await readAdminCredentials();
  if (existing?.username && existing.username !== username) {
    console.error("Credentials already exist for", existing.username, "— change via /admin/settings");
    process.exit(1);
  }

  const record: AdminCredentials = {
    username,
    passwordHash: hashPassword(password),
    updatedAt: new Date().toISOString(),
  };
  await put("admin/credentials.json", JSON.stringify(record), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
  console.log("Admin credentials saved for", username);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
