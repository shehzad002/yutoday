import { revalidatePath } from "next/cache";
import { notifySearchEngines } from "./notify-index";

export function revalidateSeo(slugs: string[] = []) {
  revalidatePath("/");
  revalidatePath("/latest");
  revalidatePath("/trending");
  revalidatePath("/sitemap.xml");
  revalidatePath("/news-sitemap.xml");
  revalidatePath("/feed.xml");
  for (const slug of slugs) revalidatePath(`/news/${slug}`);
  void notifySearchEngines(slugs);
}
