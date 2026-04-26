import { z } from "zod";

export const RebalanceActionSchema = z.object({
  symbol: z.string(),
  action: z.enum(["vender", "comprar", "mantener"]),
  qtyDelta: z.number(),
  amountEur: z.number(),
  reason: z.string(),
});

export const AllocationItemSchema = z.object({
  symbol: z.string(),
  targetPct: z.number(),
  rationale: z.string(),
});

export const RiskAssessmentItemSchema = z.object({
  symbol: z.string(),
  riskScore: z.number().min(0).max(100),
  aiTargetPct: z.number().min(0).max(100),
  rationale: z.string(),
});

export const RecommendationOutputSchema = z.object({
  allocation: z.array(AllocationItemSchema),
  rebalanceActions: z.array(RebalanceActionSchema),
  riskAssessment: z.array(RiskAssessmentItemSchema).default([]),
  commentary: z.string(),
});

export type RecommendationOutput = z.infer<typeof RecommendationOutputSchema>;

export const HoldingSnapshotSchema = z.object({
  symbol: z.string(),
  name: z.string(),
  kind: z.string(),
  quantity: z.number(),
  price: z.number(),
  value: z.number(),
  currentPct: z.number(),
  targetPct: z.number(),
  tolerancePct: z.number(),
  state: z.enum(["in", "over", "under"]),
});

export const SnapshotSchema = z.object({
  totalValue: z.number(),
  currency: z.string(),
  holdings: z.array(HoldingSnapshotSchema),
  alerts: z.array(
    z.object({
      symbol: z.string(),
      kind: z.enum(["overweight", "underweight"]),
      currentPct: z.number(),
      targetPct: z.number(),
      suggestedDeltaQty: z.number(),
      suggestedDeltaValue: z.number(),
    }),
  ),
  headlines: z.array(
    z.object({
      source: z.string(),
      title: z.string(),
      publishedAt: z.string(),
      tags: z.array(z.string()),
    }),
  ),
});

export type Snapshot = z.infer<typeof SnapshotSchema>;
