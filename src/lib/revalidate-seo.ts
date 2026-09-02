import { revalidatePath } from "next/cache";

export function revalidateSeo(slugs: string[] = []) {
  revalidatePath("/");
  revalidatePath("/trending");
  revalidatePath("/sitemap.xml");
  revalidatePath("/news-sitemap.xml");
  revalidatePath("/feed.xml");
  for (const slug of slugs) revalidatePath(`/news/${slug}`);
}
