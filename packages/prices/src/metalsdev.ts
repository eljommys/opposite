// metals.dev free tier returns prices per troy ounce.
// Map: XAU=gold, XAG=silver, XPT=platinum, XPD=palladium.
const BASE = "https://api.metals.dev/v1/latest";

type Response = {
  status: string;
  metals: Record<string, number>;
  currencies?: Record<string, number>;
};

const SYMBOL_MAP: Record<string, string> = {
  XAU: "gold",
  XAG: "silver",
  XPT: "platinum",
  XPD: "palladium",
};

export async function fetchMetalsEUR(
  symbols: string[],
): Promise<Record<string, number>> {
  if (symbols.length === 0) return {};
  const key = process.env.METALS_DEV_API_KEY;
  if (!key) throw new Error("METALS_DEV_API_KEY missing");

  const url = new URL(BASE);
  url.searchParams.set("api_key", key);
  url.searchParams.set("currency", "EUR");
  url.searchParams.set("unit", "toz");

  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`metals.dev ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as Response;
  if (data.status !== "success") {
    throw new Error("metals.dev non-success status");
  }

  const out: Record<string, number> = {};
  for (const sym of symbols) {
    const key = SYMBOL_MAP[sym.toUpperCase()];
    if (!key) continue;
    const price = data.metals[key];
    if (typeof price === "number") out[sym] = price;
  }
  return out;
}
