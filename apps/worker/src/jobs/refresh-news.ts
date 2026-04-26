import { prisma } from "@opposite/db";
import { fetchAllFeeds } from "@opposite/news";

export async function refreshNews(): Promise<number> {
  const items = await fetchAllFeeds();
  let n = 0;
  for (const it of items) {
    try {
      await prisma.newsItem.upsert({
        where: { url: it.url },
        update: {},
        create: {
          feedSource: it.feedSource,
          title: it.title,
          url: it.url,
          publishedAt: it.publishedAt,
          summary: it.summary,
          assetTags: it.assetTags,
        },
      });
      n++;
    } catch (e) {
      // duplicate or transient — ignore
    }
  }
  console.log(`[news] processed ${n} items (${items.length} fetched)`);
  return n;
}
