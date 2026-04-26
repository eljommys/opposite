import { prisma } from "./index";

export type PerAsset = {
  assetId: string;
  symbol: string;
  kind: string;
  qty: number;
  price: number;
  value: number;
};

export type PortfolioPoint = {
  date: Date;
  totalValue: number;
  perAsset: PerAsset[];
};

function dayStart(d: Date): Date {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

function dayEnd(d: Date): Date {
  const x = new Date(d);
  x.setUTCHours(23, 59, 59, 999);
  return x;
}

export async function computePortfolioForDate(date: Date): Promise<PortfolioPoint> {
  const cutoff = dayEnd(date);
  const assets = await prisma.asset.findMany({
    include: { holdings: true },
  });

  let total = 0;
  const perAsset: PerAsset[] = [];

  for (const a of assets) {
    // Lots acquired on/before cutoff (works for both cash deposits and asset lots).
    const lotsQty = a.holdings.reduce(
      (s, h) => s + (h.acquiredAt <= cutoff ? h.quantity : 0),
      0,
    );
    const qty =
      a.kind === "cash" ? (a.manualValue ?? 0) + lotsQty : lotsQty;

    // Price for this date: latest tick before/at cutoff.
    let price = 0;
    const tick = await prisma.priceTick.findFirst({
      where: { assetId: a.id, fetchedAt: { lte: cutoff } },
      orderBy: { fetchedAt: "desc" },
    });
    if (tick) {
      price = tick.price;
    } else if (a.kind === "cash" && a.priceSource === "manual") {
      // Manual USD cash — price always 1.
      price = 1;
    } else if (a.holdings.length > 0) {
      // Fallback: use most recent lot cost basis up to cutoff.
      const lots = a.holdings
        .filter((h) => h.acquiredAt <= cutoff)
        .sort((x, y) => y.acquiredAt.getTime() - x.acquiredAt.getTime());
      if (lots.length > 0) price = lots[0].costBasis;
    }

    const value = qty * price;
    total += value;
    perAsset.push({
      assetId: a.id,
      symbol: a.symbol,
      kind: a.kind,
      qty,
      price,
      value,
    });
  }

  return { date: dayStart(date), totalValue: total, perAsset };
}

export async function upsertSnapshot(date: Date): Promise<PortfolioPoint> {
  const point = await computePortfolioForDate(date);
  await prisma.portfolioSnapshot.upsert({
    where: { date: point.date },
    update: { totalValue: point.totalValue, perAsset: point.perAsset as object },
    create: {
      date: point.date,
      totalValue: point.totalValue,
      perAsset: point.perAsset as object,
    },
  });
  return point;
}

/**
 * Recompute snapshots day-by-day from `from` to `to` (inclusive).
 * Use this when a lot is added with a retroactive `acquiredAt` so historical
 * values reflect the new ownership.
 */
export async function backfillRange(from: Date, to: Date): Promise<number> {
  const start = dayStart(from);
  const end = dayStart(to);
  let cur = start;
  let n = 0;
  while (cur.getTime() <= end.getTime()) {
    await upsertSnapshot(cur);
    n++;
    cur = new Date(cur.getTime() + 24 * 60 * 60 * 1000);
  }
  return n;
}

export async function getEarliestLotDate(): Promise<Date | null> {
  const lot = await prisma.holding.findFirst({
    orderBy: { acquiredAt: "asc" },
  });
  return lot?.acquiredAt ?? null;
}
