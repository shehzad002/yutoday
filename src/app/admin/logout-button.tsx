"use client";

export function AdminLogoutButton() {
  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  return (
    <button
      type="button"
      onClick={logout}
      style={{
        background: "none",
        border: "none",
        padding: 0,
        color: "#555",
        textDecoration: "underline",
        cursor: "pointer",
        font: "inherit",
      }}
    >
      Sign out
    </button>
  );
}
