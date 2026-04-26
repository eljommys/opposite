import Parser from "rss-parser";
import { FEEDS, inferTags, type FeedDef } from "./feeds";

const parser = new Parser({
  timeout: 15000,
  headers: { "User-Agent": "opposite-panel/0.1 (+rss)" },
});

export type ParsedNewsItem = {
  feedSource: string;
  title: string;
  url: string;
  publishedAt: Date;
  summary: string | null;
  assetTags: string[];
};

export async function fetchAllFeeds(): Promise<ParsedNewsItem[]> {
  const results = await Promise.allSettled(FEEDS.map(fetchFeed));
  const items: ParsedNewsItem[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") items.push(...r.value);
    else console.warn("[news] feed failed:", r.reason);
  }
  return items;
}

export async function fetchFeed(def: FeedDef): Promise<ParsedNewsItem[]> {
  const feed = await parser.parseURL(def.url);
  const out: ParsedNewsItem[] = [];
  for (const item of feed.items) {
    if (!item.link || !item.title) continue;
    const summary = (item.contentSnippet ?? item.content ?? "").slice(0, 600) || null;
    const date = item.isoDate
      ? new Date(item.isoDate)
      : item.pubDate
        ? new Date(item.pubDate)
        : new Date();
    const tags = inferTags(
      `${item.title} ${summary ?? ""}`,
      def.defaultTags,
    );
    out.push({
      feedSource: def.name,
      title: item.title.trim(),
      url: item.link,
      publishedAt: date,
      summary,
      assetTags: tags,
    });
  }
  return out;
}
