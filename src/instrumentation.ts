export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.VERCEL) {
    const { ensureArticles } = await import("./lib/store");
    void ensureArticles();
    return;
  }
  if (!/^(1|true|yes|on)$/i.test(process.env.NEWSROOM_LOCAL || "")) return;
  const { startNewsLoop } = await import("./lib/scheduler");
  startNewsLoop();
}
