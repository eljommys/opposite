import "server-only";
import { prisma } from "@opposite/db";
import type {
  ActiveAlert,
  Delta,
  Holding,
  NewsItem,
  PortfolioDeltas,
  PortfolioHistoryPoint,
  Recommendation,
  RiskAssessment,
  Sparks,
} from "@/lib/types";

export async function getHoldingsForUI(): Promise<Holding[]> {
  const assets = await prisma.asset.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      holdings: { orderBy: { acquiredAt: "asc" } },
      riskAssessments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  return assets.map((a) => {
    const lotsQty = a.holdings.reduce((s, h) => s + h.quantity, 0);
    const qty =
      a.kind === "cash" ? (a.manualValue ?? 0) + lotsQty : lotsQty;
    const lots = a.holdings.map((h) => ({
      id: h.id,
      qty: h.quantity,
      cost: h.costBasis,
      date: h.acquiredAt.toISOString().slice(0, 10),
    }));
    const latestRisk = a.riskAssessments[0];
    return {
      id: a.id,
      symbol: a.symbol,
      name: a.name,
      type: a.kind,
      qty,
      price: a.currentPrice,
      target: a.targetPct,
      tol: a.tolerancePct,
      currency: a.currency,
      aiTarget: a.aiTargetPct ?? null,
      aiTargetUpdatedAt: a.aiTargetUpdatedAt?.toISOString() ?? null,
      aiRiskScore: a.aiRiskScore ?? null,
      aiRationale: latestRisk?.rationale ?? null,
      lots,
    };
  });
}

export async function getRecommendationsForUI(): Promise<Recommendation[]> {
  const recs = await prisma.recommendation.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return recs.map((r) => ({
    id: r.id,
    date: r.createdAt.toISOString(),
    trigger: r.trigger,
    summary: extractSummary(r.responseMarkdown),
    body: r.responseMarkdown,
  }));
}

export async function getNewsForUI(): Promise<NewsItem[]> {
  const items = await prisma.newsItem.findMany({
    orderBy: { publishedAt: "desc" },
    take: 100,
  });
  return items.map((n) => ({
    id: n.id,
    source: n.feedSource,
    time: n.publishedAt.toISOString(),
    title: n.title,
    summary: n.summary ?? "",
    tags: n.assetTags,
    url: n.url,
  }));
}

export async function getProfileMarkdown(): Promise<string> {
  const p = await prisma.profile.findUnique({ where: { id: 1 } });
  return p?.markdown ?? "";
}

export async function getLastSync(): Promise<number> {
  const tick = await prisma.priceTick.findFirst({
    orderBy: { fetchedAt: "desc" },
  });
  return tick?.fetchedAt.getTime() ?? Date.now();
}

export async function getActiveAlerts(): Promise<ActiveAlert[]> {
  const alerts = await prisma.alert.findMany({
    where: { dismissedAt: null },
    orderBy: { createdAt: "desc" },
    include: { asset: true },
  });
  return alerts.map((al) => ({
    id: al.id,
    symbol: al.asset.symbol,
    name: al.asset.name,
    state: al.kind === "overweight" ? "over" : "under",
    dev: al.currentPct - al.targetPct,
    action: al.kind === "overweight" ? "vender" : "comprar",
    amountEur: al.suggestedDeltaValue,
    qtyDelta: al.suggestedDeltaQty,
    createdAt: al.createdAt.toISOString(),
  }));
}

export async function getSparks(hours = 24): Promise<Sparks> {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);
  const ticks = await prisma.priceTick.findMany({
    where: { fetchedAt: { gte: since } },
    orderBy: { fetchedAt: "asc" },
    select: { assetId: true, fetchedAt: true, price: true },
  });
  const out: Sparks = {};
  for (const t of ticks) {
    (out[t.assetId] ??= []).push({
      t: t.fetchedAt.getTime(),
      v: t.price,
    });
  }
  return out;
}

export async function getRiskHistory(limitPerAsset = 30): Promise<{
  byAsset: Record<string, { t: number; aiTarget: number; risk: number }[]>;
  latest: RiskAssessment[];
}> {
  const items = await prisma.assetRiskAssessment.findMany({
    orderBy: { createdAt: "desc" },
    include: { asset: true },
    take: limitPerAsset * 50,
  });
  const byAsset: Record<string, { t: number; aiTarget: number; risk: number }[]> = {};
  const latestByAsset = new Map<string, RiskAssessment>();
  for (const it of items) {
    const arr = (byAsset[it.assetId] ??= []);
    if (arr.length < limitPerAsset) {
      arr.push({
        t: it.createdAt.getTime(),
        aiTarget: it.aiTargetPct,
        risk: it.riskScore,
      });
    }
    if (!latestByAsset.has(it.assetId)) {
      latestByAsset.set(it.assetId, {
        id: it.id,
        assetId: it.assetId,
        symbol: it.asset.symbol,
        name: it.asset.name,
        riskScore: it.riskScore,
        aiTargetPct: it.aiTargetPct,
        aiTargetRaw: it.aiTargetRaw,
        rationale: it.rationale,
        createdAt: it.createdAt.toISOString(),
      });
    }
  }
  // Reverse each asset's series so it's chronological for sparkline.
  for (const k of Object.keys(byAsset)) byAsset[k].reverse();
  return { byAsset, latest: [...latestByAsset.values()] };
}

export async function getPortfolioDeltas(): Promise<PortfolioDeltas> {
  const all = await prisma.portfolioSnapshot.findMany({
    orderBy: { date: "asc" },
    select: { date: true, totalValue: true },
  });
  if (all.length === 0) {
    return { current: 0, earliestDate: null, deltas: [] };
  }
  const last = all[all.length - 1];
  const current = last.totalValue;
  const earliestDate = all[0].date.toISOString().slice(0, 10);

  const now = new Date(last.date);
  const dayMs = 24 * 60 * 60 * 1000;
  const ytdStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));

  const targets: { label: string; ref: Date }[] = [
    { label: "24h", ref: new Date(now.getTime() - dayMs) },
    { label: "7d", ref: new Date(now.getTime() - 7 * dayMs) },
    { label: "30d", ref: new Date(now.getTime() - 30 * dayMs) },
    { label: "90d", ref: new Date(now.getTime() - 90 * dayMs) },
    { label: "YTD", ref: ytdStart },
    { label: "1y", ref: new Date(now.getTime() - 365 * dayMs) },
    { label: "All", ref: all[0].date },
  ];

  const deltas: Delta[] = targets.map(({ label, ref }) => {
    // Pick latest snapshot with date <= ref. Fallback to earliest if all later.
    let chosen: { date: Date; totalValue: number } | null = null;
    for (const s of all) {
      if (s.date.getTime() <= ref.getTime()) chosen = s;
      else break;
    }
    if (!chosen && all[0].date.getTime() >= ref.getTime()) {
      // Reference predates earliest: use earliest as the baseline so users
      // still see a number on first day instead of "—".
      chosen = all[0];
    }
    if (!chosen) {
      return { label, refDate: null, refValue: null, deltaAbs: null, deltaPct: null };
    }
    const deltaAbs = current - chosen.totalValue;
    const deltaPct = chosen.totalValue > 0 ? (deltaAbs / chosen.totalValue) * 100 : 0;
    return {
      label,
      refDate: chosen.date.toISOString().slice(0, 10),
      refValue: chosen.totalValue,
      deltaAbs,
      deltaPct,
    };
  });

  return { current, earliestDate, deltas };
}

export async function getPortfolioHistory(days = 90): Promise<PortfolioHistoryPoint[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  since.setUTCHours(0, 0, 0, 0);
  const snaps = await prisma.portfolioSnapshot.findMany({
    where: { date: { gte: since } },
    orderBy: { date: "asc" },
  });
  return snaps.map((s) => ({
    date: s.date.toISOString().slice(0, 10),
    totalValue: s.totalValue,
    perAsset: (s.perAsset as PortfolioHistoryPoint["perAsset"]) ?? [],
  }));
}

function extractSummary(md: string): string {
  // First non-heading paragraph, capped.
  const lines = md.split("\n").map((l) => l.trim()).filter(Boolean);
  const first =
    lines.find((l) => !l.startsWith("#") && !l.startsWith(">")) ?? lines[0] ?? "";
  return first.slice(0, 220);
}
