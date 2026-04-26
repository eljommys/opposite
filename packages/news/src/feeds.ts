export type FeedDef = {
  name: string;
  url: string;
  defaultTags: string[];
};

export const FEEDS: FeedDef[] = [
  // Crypto
  { name: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/", defaultTags: ["BTC", "ETH"] },
  { name: "CoinTelegraph", url: "https://cointelegraph.com/rss", defaultTags: ["BTC", "ETH"] },
  { name: "Bitcoin Magazine", url: "https://bitcoinmagazine.com/.rss/full/", defaultTags: ["BTC"] },
  // Metals / commodities / uranium
  { name: "Kitco News", url: "https://www.kitco.com/rss/KitcoNews.xml", defaultTags: ["XAU", "XAG"] },
  { name: "World Nuclear News", url: "https://www.world-nuclear-news.org/rss", defaultTags: ["URANIUM"] },
  { name: "Mining.com", url: "https://www.mining.com/feed/", defaultTags: ["XAU", "XAG", "URANIUM"] },
  // Macro
  { name: "Reuters Markets", url: "https://www.reutersagency.com/feed/?best-topics=business-finance&post_type=best", defaultTags: ["MACRO"] },
];

const TAG_KEYWORDS: Array<{ tag: string; patterns: RegExp[] }> = [
  { tag: "BTC", patterns: [/\bbitcoin\b/i, /\bbtc\b/i] },
  { tag: "ETH", patterns: [/\bethereum\b/i, /\beth\b/i] },
  { tag: "XAU", patterns: [/\bgold\b/i, /\boro\b/i] },
  { tag: "XAG", patterns: [/\bsilver\b/i, /\bplata\b/i] },
  { tag: "URANIUM", patterns: [/\buranium\b/i, /\buranio\b/i, /\bnuclear\b/i] },
  { tag: "EUR", patterns: [/\beuro\b/i, /\bECB\b/, /\bBCE\b/] },
  { tag: "USD", patterns: [/\bdollar\b/i, /\bdólar\b/i, /\bFed\b/] },
];

export function inferTags(text: string, defaults: string[]): string[] {
  const found = new Set<string>();
  for (const { tag, patterns } of TAG_KEYWORDS) {
    if (patterns.some((re) => re.test(text))) found.add(tag);
  }
  // Fall back to feed defaults if nothing matched.
  if (found.size === 0) defaults.forEach((d) => found.add(d));
  return [...found];
}
