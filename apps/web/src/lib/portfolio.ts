import type { Holding } from "@/lib/types";

export type EnrichedHolding = Holding & {
  value: number;
  cost: number;
  pct: number;
  dev: number;
  state: "in" | "over" | "under";
};

export type Alert = {
  id: string;
  symbol: string;
  name: string;
  state: "over" | "under";
  dev: number;
  action: "vender" | "comprar";
  amountEur: number;
  qtyDelta: number;
};

export type Totals = {
  total: number;
  d24: number;
  d24Eur: number;
  ytd: number;
  ytdEur: number;
  items: EnrichedHolding[];
  alerts: Alert[];
};

export function computeTotals(holdings: Holding[]): Totals {
  const items = holdings.map((h) => {
    const value = h.qty * h.price;
    const cost = h.lots.reduce((s, l) => s + l.qty * l.cost, 0);
    return { ...h, value, cost };
  });
  const total = items.reduce((s, h) => s + h.value, 0);
  const d24Pct = -0.42;
  const d24Eur = (total * d24Pct) / 100;
  const ytdPct = 7.83;
  const ytdEur = (total * ytdPct) / 100;

  const enriched: EnrichedHolding[] = items.map((h) => {
    const pct = total > 0 ? (h.value / total) * 100 : 0;
    const dev = pct - h.target;
    let state: EnrichedHolding["state"] = "in";
    if (dev > h.tol) state = "over";
    else if (dev < -h.tol) state = "under";
    return { ...h, pct, dev, state };
  });

  const alerts: Alert[] = enriched
    .filter((h) => h.state !== "in")
    .map((h) => {
      const targetVal = total * (h.target / 100);
      const diff = h.value - targetVal;
      const action: Alert["action"] = diff > 0 ? "vender" : "comprar";
      const qtyDelta = h.price > 0 ? Math.abs(diff) / h.price : 0;
      return {
        id: h.id,
        symbol: h.symbol,
        name: h.name,
        state: h.state as "over" | "under",
        dev: h.dev,
        action,
        amountEur: Math.abs(diff),
        qtyDelta,
      };
    });

  return {
    total,
    d24: d24Pct,
    d24Eur,
    ytd: ytdPct,
    ytdEur,
    items: enriched,
    alerts,
  };
}
