import { prisma, AlertKind } from "@opposite/db";

export async function checkRebalance(): Promise<number> {
  const assets = await prisma.asset.findMany({
    include: { holdings: true },
  });

  const valued = assets.map((a) => {
    const lotsQty = a.holdings.reduce((s, h) => s + h.quantity, 0);
    const qty =
      a.kind === "cash" ? (a.manualValue ?? 0) + lotsQty : lotsQty;
    const value = qty * a.currentPrice;
    return { asset: a, qty, value };
  });
  const total = valued.reduce((s, v) => s + v.value, 0);
  if (total <= 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let created = 0;
  for (const v of valued) {
    const pct = (v.value / total) * 100;
    const dev = pct - v.asset.targetPct;
    let kind: AlertKind | null = null;
    if (dev > v.asset.tolerancePct) kind = AlertKind.overweight;
    else if (dev < -v.asset.tolerancePct) kind = AlertKind.underweight;
    if (!kind) continue;

    const existing = await prisma.alert.findFirst({
      where: {
        assetId: v.asset.id,
        kind,
        createdAt: { gte: today },
        dismissedAt: null,
      },
    });
    if (existing) continue;

    const targetVal = total * (v.asset.targetPct / 100);
    const diff = v.value - targetVal;
    const deltaQty = v.asset.currentPrice > 0 ? Math.abs(diff) / v.asset.currentPrice : 0;

    await prisma.alert.create({
      data: {
        assetId: v.asset.id,
        kind,
        currentPct: pct,
        targetPct: v.asset.targetPct,
        suggestedDeltaQty: deltaQty,
        suggestedDeltaValue: Math.abs(diff),
      },
    });
    created++;
  }
  if (created > 0) console.log(`[alerts] created ${created}`);
  return created;
}
