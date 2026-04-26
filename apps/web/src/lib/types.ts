export type AssetType = "crypto" | "metal" | "equity" | "cash" | "manual";

export type Lot = {
  id: string;
  qty: number;
  cost: number;
  date: string;
};

export type Holding = {
  id: string;
  symbol: string;
  name: string;
  type: AssetType;
  qty: number;
  price: number;
  target: number;
  tol: number;
  currency: string;
  aiTarget: number | null;
  aiTargetUpdatedAt: string | null;
  aiRiskScore: number | null;
  aiRationale: string | null;
  lots: Lot[];
};

export type Recommendation = {
  id: string;
  date: string;
  trigger: "cron" | "manual";
  summary: string;
  body: string;
};

export type NewsItem = {
  id: string;
  source: string;
  time: string;
  title: string;
  summary: string;
  tags: string[];
  url: string;
};

export type ActiveAlert = {
  id: string;
  symbol: string;
  name: string;
  state: "over" | "under";
  dev: number;
  action: "vender" | "comprar";
  amountEur: number;
  qtyDelta: number;
  createdAt: string;
};

export type SparkPoint = { t: number; v: number };
export type Sparks = Record<string, SparkPoint[]>;

export type PortfolioHistoryPoint = {
  date: string;
  totalValue: number;
  perAsset: {
    assetId: string;
    symbol: string;
    kind: string;
    qty: number;
    price: number;
    value: number;
  }[];
};

export type Delta = {
  label: string;
  refDate: string | null;
  refValue: number | null;
  deltaAbs: number | null;
  deltaPct: number | null;
};

export type PortfolioDeltas = {
  current: number;
  earliestDate: string | null;
  deltas: Delta[];
};

export type RiskAssessment = {
  id: string;
  assetId: string;
  symbol: string;
  name: string;
  riskScore: number;
  aiTargetPct: number;
  aiTargetRaw: number;
  rationale: string;
  createdAt: string;
};

// Re-export DB-side types when needed.
export type { Asset, Holding as DBHolding } from "@opposite/db";
