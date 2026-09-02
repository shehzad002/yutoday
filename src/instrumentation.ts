export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.VERCEL) {
    const { ensureArticles } = await import("./lib/store");
    void ensureArticles(true);
    return;
  }
  const { startNewsLoop } = await import("./lib/scheduler");
  startNewsLoop();
}
