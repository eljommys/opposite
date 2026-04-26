import yahooFinance from "yahoo-finance2";

yahooFinance.suppressNotices(["yahooSurvey"]);

export type YahooSearchHit = {
  symbol: string;
  name: string;
  exchange?: string;
  quoteType: string;
};

export async function searchYahoo(q: string): Promise<YahooSearchHit[]> {
  if (!q || q.trim().length < 2) return [];
  try {
    const res = await yahooFinance.search(q, { quotesCount: 12, newsCount: 0 });
    const out: YahooSearchHit[] = [];
    for (const r of res.quotes ?? []) {
      // The shape varies; only keep entries with a usable symbol.
      const symbol = (r as { symbol?: string }).symbol;
      if (!symbol) continue;
      const quoteType = (r as { quoteType?: string }).quoteType ?? "EQUITY";
      const name =
        (r as { shortname?: string; longname?: string; name?: string }).shortname ||
        (r as { longname?: string }).longname ||
        (r as { name?: string }).name ||
        symbol;
      const exchange = (r as { exchDisp?: string; exchange?: string }).exchDisp ||
        (r as { exchange?: string }).exchange;
      out.push({ symbol, name, exchange, quoteType });
    }
    return out;
  } catch {
    return [];
  }
}

export async function fetchYahooQuotesEUR(
  symbols: string[],
): Promise<Record<string, number>> {
  if (symbols.length === 0) return {};
  const out: Record<string, number> = {};
  const quotes = await yahooFinance.quote(symbols);
  const list = Array.isArray(quotes) ? quotes : [quotes];

  // Cache USD->EUR if any non-EUR quote.
  let usdEur: number | null = null;
  const getUsdEur = async () => {
    if (usdEur !== null) return usdEur;
    const fx = await yahooFinance.quote("EURUSD=X");
    const eurUsd = fx.regularMarketPrice ?? 0;
    usdEur = eurUsd > 0 ? 1 / eurUsd : 0;
    return usdEur;
  };

  for (const q of list) {
    const sym = q.symbol;
    const px = q.regularMarketPrice;
    if (!sym || typeof px !== "number") continue;
    const ccy = q.currency ?? "USD";
    if (ccy === "EUR") {
      out[sym] = px;
    } else if (ccy === "USD") {
      out[sym] = px * (await getUsdEur());
    } else {
      out[sym] = px;
    }
  }
  return out;
}
