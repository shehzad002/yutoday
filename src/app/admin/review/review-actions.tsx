"use client";

import { useState } from "react";

export function ReviewActions({ clusterId, slug }: { clusterId: string; slug: string }) {
  const [state, setState] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function decide(action: "publish" | "reject") {
    setBusy(true);
    setState("");
    try {
      const response = await fetch("/api/admin/review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ clusterId, action }),
      });
      const result = await response.json();
      setState(result.published ? `Published /news/${result.slug}` : result.reason || "Done");
    } catch (error) {
      setState(error instanceof Error ? error.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: 18, display: "flex", gap: 10, alignItems: "center" }}>
      <button
        onClick={() => decide("publish")}
        disabled={busy}
        style={{ padding: "8px 16px", background: "#0a7", color: "#fff", border: 0, borderRadius: 6 }}
      >
        Publish
      </button>
      <button
        onClick={() => decide("reject")}
        disabled={busy}
        style={{ padding: "8px 16px", background: "#eee", border: "1px solid #ccc", borderRadius: 6 }}
      >
        Reject
      </button>
      <code style={{ color: "#666", fontSize: 12 }}>{slug}</code>
      {state && <span style={{ fontSize: 14 }}>{state}</span>}
    </div>
  );
}
