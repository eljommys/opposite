import { prisma, RecoTrigger } from "@opposite/db";
import { generateRecommendation, type Snapshot } from "@opposite/ai";

export async function runRecommendation(
  trigger: RecoTrigger = RecoTrigger.cron,
) {
  const profile = await prisma.profile.findUnique({ where: { id: 1 } });
  if (!profile) throw new Error("Profile not initialized");

  const assets = await prisma.asset.findMany({
    include: { holdings: true },
  });
  const bySymbol = new Map(assets.map((a) => [a.symbol, a]));

  const valued = assets.map((a) => {
    const lotsQty = a.holdings.reduce((s, h) => s + h.quantity, 0);
    const qty =
      a.kind === "cash" ? (a.manualValue ?? 0) + lotsQty : lotsQty;
    const value = qty * a.currentPrice;
    return { a, qty, value };
  });
  const totalValue = valued.reduce((s, v) => s + v.value, 0);

  const snapshotHoldings = valued.map(({ a, qty, value }) => {
    const currentPct = totalValue > 0 ? (value / totalValue) * 100 : 0;
    const dev = currentPct - a.targetPct;
    let state: "in" | "over" | "under" = "in";
    if (dev > a.tolerancePct) state = "over";
    else if (dev < -a.tolerancePct) state = "under";
    return {
      symbol: a.symbol,
      name: a.name,
      kind: a.kind,
      quantity: qty,
      price: a.currentPrice,
      value,
      currentPct,
      targetPct: a.targetPct,
      tolerancePct: a.tolerancePct,
      state,
    };
  });

  const activeAlerts = await prisma.alert.findMany({
    where: { dismissedAt: null },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { asset: true },
  });

  const headlines = await prisma.newsItem.findMany({
    orderBy: { publishedAt: "desc" },
    take: 25,
  });

  const snapshot: Snapshot = {
    totalValue,
    currency: "USD",
    holdings: snapshotHoldings,
    alerts: activeAlerts.map((al) => ({
      symbol: al.asset.symbol,
      kind: al.kind,
      currentPct: al.currentPct,
      targetPct: al.targetPct,
      suggestedDeltaQty: al.suggestedDeltaQty,
      suggestedDeltaValue: al.suggestedDeltaValue,
    })),
    headlines: headlines.map((h) => ({
      source: h.feedSource,
      title: h.title,
      publishedAt: h.publishedAt.toISOString(),
      tags: h.assetTags,
    })),
  };

  const result = await generateRecommendation({
    profileMarkdown: profile.markdown,
    snapshot,
  });

  const rec = await prisma.recommendation.create({
    data: {
      trigger,
      inputSnapshot: snapshot as unknown as object,
      responseMarkdown: result.output.commentary,
      responseJson: result.output as unknown as object,
      tokenUsage: result.tokenUsage,
    },
  });

  await persistRiskAssessments(rec.id, result.output.riskAssessment, bySymbol);

  console.log(
    `[reco] saved ${rec.id} (trigger=${trigger}, risk items=${result.output.riskAssessment.length})`,
  );
  return rec;
}

async function persistRiskAssessments(
  recommendationId: string,
  items: { symbol: string; riskScore: number; aiTargetPct: number; rationale: string }[],
  bySymbol: Map<string, { id: string; targetPct: number; tolerancePct: number }>,
) {
  const now = new Date();
  for (const item of items) {
    const asset = bySymbol.get(item.symbol);
    if (!asset) continue;
    const lo = Math.max(0, asset.targetPct - asset.tolerancePct);
    const hi = Math.min(100, asset.targetPct + asset.tolerancePct);
    const clamped = Math.min(hi, Math.max(lo, item.aiTargetPct));
    await prisma.$transaction([
      prisma.assetRiskAssessment.create({
        data: {
          assetId: asset.id,
          recommendationId,
          riskScore: item.riskScore,
          aiTargetPct: clamped,
          aiTargetRaw: item.aiTargetPct,
          rationale: item.rationale,
        },
      }),
      prisma.asset.update({
        where: { id: asset.id },
        data: {
          aiTargetPct: clamped,
          aiTargetUpdatedAt: now,
          aiRiskScore: item.riskScore,
        },
      }),
    ]);
  }
}
