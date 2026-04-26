export type CatalogKind = "crypto" | "metal" | "equity" | "cash";
export type CatalogSource = "coinbase" | "metalsdev" | "yahoo" | "manual";

export type CatalogEntry = {
  symbol: string;
  name: string;
  kind: CatalogKind;
  priceSource: CatalogSource;
  priceSourceId: string;
  currency: string;
  category?: string;
};

const crypto = (s: string, n: string): CatalogEntry => ({
  symbol: s,
  name: n,
  kind: "crypto",
  priceSource: "coinbase",
  priceSourceId: `${s}-USD`,
  currency: "USD",
});

const metal = (s: string, n: string): CatalogEntry => ({
  symbol: s,
  name: n,
  kind: "metal",
  priceSource: "metalsdev",
  priceSourceId: s,
  currency: "USD",
});

const yahoo = (
  s: string,
  n: string,
  category?: string,
): CatalogEntry => ({
  symbol: s,
  name: n,
  kind: "equity",
  priceSource: "yahoo",
  priceSourceId: s,
  currency: "USD",
  category,
});

const cashManual = (s: string, n: string): CatalogEntry => ({
  symbol: s,
  name: n,
  kind: "cash",
  priceSource: "manual",
  priceSourceId: "",
  currency: s,
});

const cashCoinbase = (s: string, n: string): CatalogEntry => ({
  symbol: s,
  name: n,
  kind: "cash",
  priceSource: "coinbase",
  priceSourceId: `${s}-USD`,
  currency: s,
});

const cashYahoo = (s: string, n: string): CatalogEntry => ({
  symbol: s,
  name: n,
  kind: "cash",
  priceSource: "yahoo",
  priceSourceId: `${s}USD=X`,
  currency: s,
});

export const CATALOG: CatalogEntry[] = [
  // Crypto
  crypto("BTC", "Bitcoin"),
  crypto("ETH", "Ethereum"),
  crypto("SOL", "Solana"),
  crypto("ADA", "Cardano"),
  crypto("DOT", "Polkadot"),
  crypto("AVAX", "Avalanche"),
  crypto("LINK", "Chainlink"),
  crypto("MATIC", "Polygon"),
  crypto("DOGE", "Dogecoin"),
  crypto("XRP", "XRP"),
  crypto("ATOM", "Cosmos"),
  crypto("LTC", "Litecoin"),

  // Metales
  metal("XAU", "Oro (oz)"),
  metal("XAG", "Plata (oz)"),
  metal("XPT", "Platino (oz)"),
  metal("XPD", "Paladio (oz)"),

  // Uranio
  yahoo("URA", "Global X Uranium ETF", "uranium"),
  yahoo("U.UN", "Sprott Physical Uranium Trust (TSX)", "uranium"),
  yahoo("SRUUF", "Sprott Physical Uranium (US OTC)", "uranium"),
  yahoo("CCJ", "Cameco", "uranium"),
  yahoo("YCA.L", "Yellow Cake plc (LSE)", "uranium"),
  yahoo("KAP.IL", "Kazatomprom (LSE)", "uranium"),

  // ETFs World
  yahoo("VWCE.DE", "Vanguard FTSE All-World UCITS", "etf-world"),
  yahoo("IWDA.AS", "iShares Core MSCI World UCITS", "etf-world"),
  yahoo("VT", "Vanguard Total World Stock", "etf-world"),
  yahoo("VTI", "Vanguard Total US Stock Market", "etf-us"),
  yahoo("IXUS", "iShares Core MSCI Total Intl Stock", "etf-world"),

  // ETFs USA
  yahoo("VOO", "Vanguard S&P 500", "etf-us"),
  yahoo("SPY", "SPDR S&P 500", "etf-us"),
  yahoo("QQQ", "Invesco Nasdaq 100", "etf-us"),
  yahoo("IUSV", "iShares Core S&P US Value", "etf-us"),

  // Stocks
  yahoo("AAPL", "Apple"),
  yahoo("MSFT", "Microsoft"),
  yahoo("GOOGL", "Alphabet (Class A)"),
  yahoo("AMZN", "Amazon"),
  yahoo("NVDA", "NVIDIA"),
  yahoo("TSLA", "Tesla"),
  yahoo("META", "Meta Platforms"),
  yahoo("BRK-B", "Berkshire Hathaway B"),
  yahoo("JNJ", "Johnson & Johnson"),
  yahoo("JPM", "JPMorgan Chase"),
  yahoo("V", "Visa"),
  yahoo("MA", "Mastercard"),
  yahoo("ASML", "ASML Holding"),
  yahoo("NESN.SW", "Nestlé (SIX)"),
  yahoo("MC.PA", "LVMH (Paris)"),
  yahoo("SAP.DE", "SAP (Xetra)"),

  // Índices
  yahoo("^GSPC", "S&P 500", "index"),
  yahoo("^NDX", "Nasdaq 100", "index"),
  yahoo("^DJI", "Dow Jones Industrial", "index"),
  yahoo("^IXIC", "Nasdaq Composite", "index"),
  yahoo("^STOXX50E", "Euro Stoxx 50", "index"),
  yahoo("^IBEX", "IBEX 35", "index"),
  yahoo("^FTSE", "FTSE 100", "index"),
  yahoo("^N225", "Nikkei 225", "index"),

  // Cash
  cashManual("USD", "US Dollar"),
  cashCoinbase("EUR", "Euro"),
  cashCoinbase("GBP", "British Pound"),
  cashCoinbase("CHF", "Swiss Franc"),
  cashCoinbase("JPY", "Japanese Yen"),
  cashCoinbase("CAD", "Canadian Dollar"),
  cashCoinbase("AUD", "Australian Dollar"),
  cashYahoo("AED", "UAE Dirham"),
  cashYahoo("SGD", "Singapore Dollar"),
  cashYahoo("HKD", "Hong Kong Dollar"),
];

export function findInCatalog(symbol: string): CatalogEntry | undefined {
  const up = symbol.toUpperCase();
  return CATALOG.find((c) => c.symbol.toUpperCase() === up);
}

export function searchCatalog(q: string, kind?: CatalogKind): CatalogEntry[] {
  const needle = q.trim().toLowerCase();
  return CATALOG.filter((c) => {
    if (kind && c.kind !== kind) return false;
    if (!needle) return true;
    return (
      c.symbol.toLowerCase().includes(needle) ||
      c.name.toLowerCase().includes(needle)
    );
  });
}
