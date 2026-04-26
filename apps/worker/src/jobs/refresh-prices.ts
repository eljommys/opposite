import { prisma, PriceSource } from "@opposite/db";
import {
  fetchCoinbasePricesEUR,
  fetchMetalsEUR,
  fetchYahooQuotesEUR,
} from "@opposite/prices";

export async function refreshPrices(filter?: PriceSource[]): Promise<number> {
  const sources = filter ?? [
    PriceSource.coinbase,
    PriceSource.metalsdev,
    PriceSource.yahoo,
  ];
  let updated = 0;

  if (sources.includes(PriceSource.coinbase)) {
    updated += await refreshCoinbase();
  }
  if (sources.includes(PriceSource.metalsdev)) {
    updated += await refreshMetals();
  }
  if (sources.includes(PriceSource.yahoo)) {
    updated += await refreshYahoo();
  }
  return updated;
}

async function refreshCoinbase(): Promise<number> {
  const assets = await prisma.asset.findMany({
    where: { priceSource: PriceSource.coinbase },
  });
  if (assets.length === 0) return 0;
  const pairs = assets
    .map((a) => a.priceSourceId)
    .filter((x): x is string => !!x);
  const prices = await fetchCoinbasePricesEUR(pairs);
  return persist(assets, prices, "coinbase");
}

async function refreshMetals(): Promise<number> {
  const assets = await prisma.asset.findMany({
    where: { priceSource: PriceSource.metalsdev },
  });
  if (assets.length === 0) return 0;
  const symbols = assets.map((a) => a.symbol);
  const prices = await fetchMetalsEUR(symbols);
  return persist(assets, prices, "metalsdev", "symbol");
}

async function refreshYahoo(): Promise<number> {
  const assets = await prisma.asset.findMany({
    where: { priceSource: PriceSource.yahoo },
  });
  if (assets.length === 0) return 0;
  const symbols = assets
    .map((a) => a.priceSourceId ?? a.symbol)
    .filter((x): x is string => !!x);
  const prices = await fetchYahooQuotesEUR(symbols);
  return persist(assets, prices, "yahoo");
}

async function persist(
  assets: { id: string; symbol: string; priceSourceId: string | null }[],
  prices: Record<string, number>,
  source: string,
  keyBy: "priceSourceId" | "symbol" = "priceSourceId",
): Promise<number> {
  let n = 0;
  for (const a of assets) {
    const k = keyBy === "symbol" ? a.symbol : a.priceSourceId;
    if (!k) continue;
    const px = prices[k];
    if (typeof px !== "number" || !isFinite(px) || px <= 0) continue;
    await prisma.$transaction([
      prisma.asset.update({
        where: { id: a.id },
        data: { currentPrice: px },
      }),
      prisma.priceTick.create({
        data: { assetId: a.id, price: px },
      }),
    ]);
    n++;
  }
  if (n > 0) console.log(`[prices:${source}] updated ${n}`);
  return n;
}
