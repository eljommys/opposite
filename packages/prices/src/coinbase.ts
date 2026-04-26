// Coinbase public API. No key required, no auth.
// Endpoint: https://api.coinbase.com/v2/prices/{pair}/spot  (e.g. BTC-EUR)

const BASE = "https://api.coinbase.com/v2/prices";
const PRODUCTS_URL = "https://api.exchange.coinbase.com/products";

export type CoinbaseProduct = {
  id: string;
  base_currency: string;
  quote_currency: string;
  status: string;
  display_name?: string;
};

let _productsCache: { ts: number; products: CoinbaseProduct[] } | null = null;
const PRODUCTS_TTL_MS = 60 * 60 * 1000;

export async function listCoinbasePairs(): Promise<CoinbaseProduct[]> {
  if (_productsCache && Date.now() - _productsCache.ts < PRODUCTS_TTL_MS) {
    return _productsCache.products;
  }
  const res = await fetch(PRODUCTS_URL, {
    headers: { Accept: "application/json", "User-Agent": "opposite-panel/0.1" },
  });
  if (!res.ok) throw new Error(`Coinbase products ${res.status}`);
  const products = (await res.json()) as CoinbaseProduct[];
  _productsCache = { ts: Date.now(), products };
  return products;
}

type SpotResponse = {
  data: { base: string; currency: string; amount: string };
};

export async function fetchCoinbasePricesEUR(
  pairs: string[],
): Promise<Record<string, number>> {
  if (pairs.length === 0) return {};
  const out: Record<string, number> = {};
  await Promise.all(
    pairs.map(async (pair) => {
      try {
        const res = await fetch(`${BASE}/${pair}/spot`, {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return;
        const json = (await res.json()) as SpotResponse;
        const px = parseFloat(json.data.amount);
        if (isFinite(px) && px > 0) out[pair] = px;
      } catch {
        // skip individual failures
      }
    }),
  );
  return out;
}
