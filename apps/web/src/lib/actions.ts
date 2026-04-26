"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { z } from "zod";
import {
  prisma,
  AssetKind,
  PriceSource,
  backfillRange,
  upsertSnapshot,
} from "@opposite/db";
import { authOptions } from "@/lib/auth";

async function requireSession() {
  const session = await getServerSession(authOptions);
  if (!session) throw new Error("unauthorized");
}

const AssetTypeSchema = z.enum([
  "crypto",
  "metal",
  "equity",
  "cash",
  "manual",
]);

const PriceSourceSchema = z.enum([
  "coinbase",
  "metalsdev",
  "yahoo",
  "manual",
]);

const CreateHoldingSchema = z.object({
  symbol: z
    .string()
    .min(1)
    .regex(/^[A-Za-z0-9.\-^=]+$/, "símbolo con caracteres no válidos")
    .transform((s) => s.toUpperCase()),
  name: z.string().min(1),
  type: AssetTypeSchema,
  priceSource: PriceSourceSchema.optional(),
  priceSourceId: z.string().nullable().optional(),
  qty: z.number().nonnegative(),
  price: z.number().nonnegative(),
  target: z.number().min(0).max(100),
  tol: z.number().min(0).max(100),
  currency: z.string().length(3).default("USD"),
});

export async function createAsset(input: unknown) {
  await requireSession();
  const data = CreateHoldingSchema.parse(input);
  const ccy = data.currency.toUpperCase();

  let priceSource: PriceSource;
  let priceSourceId: string | null = null;

  if (data.type === "manual") {
    priceSource = PriceSource.manual;
  } else if (data.type === "cash" && ccy === "USD") {
    priceSource = PriceSource.manual;
  } else if (data.priceSource && data.priceSource !== "manual") {
    // Trust the catalog-resolved values from the picker.
    priceSource = data.priceSource as PriceSource;
    priceSourceId = (data.priceSourceId ?? "").trim() || null;
    if (!priceSourceId) {
      throw new Error("priceSourceId requerido para activos con price source");
    }
  } else {
    throw new Error(
      `priceSource requerido para tipo ${data.type}. Selecciona el activo desde el catálogo.`,
    );
  }

  const asset = await prisma.asset.create({
    data: {
      symbol: data.symbol,
      name: data.name,
      kind: data.type as AssetKind,
      priceSource,
      priceSourceId,
      currency: ccy,
      currentPrice:
        data.type === "cash" && ccy === "USD"
          ? 1
          : data.type === "manual"
            ? data.price
            : data.price || 0,
      manualValue: data.type === "cash" ? data.qty : null,
      targetPct: data.target,
      tolerancePct: data.tol,
    },
  });
  if (data.qty > 0 && data.type !== "cash") {
    await prisma.holding.create({
      data: {
        assetId: asset.id,
        quantity: data.qty,
        costBasis: data.price,
        acquiredAt: new Date(),
      },
    });
  }
  await upsertSnapshot(new Date());
  revalidatePath("/holdings");
  revalidatePath("/dashboard");
}

const UpdateAssetSchema = z.object({
  id: z.string(),
  qty: z.number().optional(),
  target: z.number().optional(),
  tol: z.number().optional(),
});

export async function updateAsset(input: unknown) {
  await requireSession();
  const data = UpdateAssetSchema.parse(input);
  const asset = await prisma.asset.findUnique({
    where: { id: data.id },
    include: { holdings: true },
  });
  if (!asset) throw new Error("asset_not_found");

  await prisma.asset.update({
    where: { id: data.id },
    data: {
      ...(data.target !== undefined && { targetPct: data.target }),
      ...(data.tol !== undefined && { tolerancePct: data.tol }),
      ...(data.qty !== undefined && asset.kind === "cash"
        ? { manualValue: data.qty }
        : {}),
    },
  });

  if (data.qty !== undefined && asset.kind !== "cash") {
    // Adjust by replacing all holdings with a single synthetic lot at avg cost.
    const totalQty = asset.holdings.reduce((s, h) => s + h.quantity, 0);
    const totalCost = asset.holdings.reduce((s, h) => s + h.quantity * h.costBasis, 0);
    const avgCost = totalQty > 0 ? totalCost / totalQty : asset.currentPrice;
    await prisma.holding.deleteMany({ where: { assetId: data.id } });
    if (data.qty > 0) {
      await prisma.holding.create({
        data: {
          assetId: data.id,
          quantity: data.qty,
          costBasis: avgCost,
          acquiredAt: new Date(),
        },
      });
    }
  }

  await upsertSnapshot(new Date());
  revalidatePath("/holdings");
  revalidatePath("/dashboard");
}

export async function deleteAsset(id: string) {
  await requireSession();
  await prisma.asset.delete({ where: { id } });
  await upsertSnapshot(new Date());
  revalidatePath("/holdings");
  revalidatePath("/dashboard");
}

const AddLotSchema = z.object({
  assetId: z.string(),
  qty: z.number().positive(),
  cost: z.number().nonnegative(),
  date: z.string(),
});

export async function addLot(input: unknown) {
  await requireSession();
  const data = AddLotSchema.parse(input);
  const acquiredAt = new Date(data.date);
  await prisma.holding.create({
    data: {
      assetId: data.assetId,
      quantity: data.qty,
      costBasis: data.cost,
      acquiredAt,
    },
  });
  // Recompute snapshots from acquisition date forward to reflect new ownership.
  await backfillRange(acquiredAt, new Date());
  revalidatePath("/holdings");
  revalidatePath("/dashboard");
}

export async function removeLot(lotId: string) {
  await requireSession();
  const lot = await prisma.holding.findUnique({ where: { id: lotId } });
  await prisma.holding.delete({ where: { id: lotId } });
  if (lot) await backfillRange(lot.acquiredAt, new Date());
  revalidatePath("/holdings");
  revalidatePath("/dashboard");
}

export async function backfillSnapshots() {
  await requireSession();
  const earliest = await prisma.holding.findFirst({
    orderBy: { acquiredAt: "asc" },
  });
  const from = earliest?.acquiredAt ?? new Date();
  const n = await backfillRange(from, new Date());
  revalidatePath("/dashboard");
  return { count: n };
}

export async function refreshTodaySnapshot() {
  await requireSession();
  await upsertSnapshot(new Date());
  revalidatePath("/dashboard");
}

const SetTargetsSchema = z.object({
  targets: z.array(
    z.object({
      id: z.string(),
      target: z.number().min(0).max(100),
      tol: z.number().min(0).max(100).optional(),
    }),
  ),
});

export async function setTargets(input: unknown) {
  await requireSession();
  const data = SetTargetsSchema.parse(input);
  const sum = data.targets.reduce((s, t) => s + t.target, 0);
  if (Math.abs(sum - 100) > 0.5) {
    throw new Error(`targets must sum 100% (got ${sum.toFixed(1)}%)`);
  }
  await prisma.$transaction(
    data.targets.map((t) =>
      prisma.asset.update({
        where: { id: t.id },
        data: {
          targetPct: t.target,
          ...(t.tol !== undefined && { tolerancePct: t.tol }),
        },
      }),
    ),
  );
  revalidatePath("/holdings");
  revalidatePath("/dashboard");
  revalidatePath("/rebalance");
}

export async function dismissAlert(id: string) {
  await requireSession();
  await prisma.alert.update({
    where: { id },
    data: { dismissedAt: new Date() },
  });
  revalidatePath("/dashboard");
}

export async function saveProfile(markdown: string) {
  await requireSession();
  await prisma.profile.upsert({
    where: { id: 1 },
    update: { markdown },
    create: { id: 1, markdown },
  });
  revalidatePath("/profile");
}
