import * as Prisma from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: Prisma.PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new Prisma.PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export const PrismaClient = Prisma.PrismaClient;
export const AssetKind = Prisma.AssetKind;
export const PriceSource = Prisma.PriceSource;
export const AlertKind = Prisma.AlertKind;
export const RecoTrigger = Prisma.RecoTrigger;

// Type aliases (Prisma generates names that double as types).
export type AssetKind = Prisma.AssetKind;
export type PriceSource = Prisma.PriceSource;
export type AlertKind = Prisma.AlertKind;
export type RecoTrigger = Prisma.RecoTrigger;

export type {
  Asset,
  Holding,
  PriceTick,
  Recommendation,
  Alert,
  NewsItem,
  Profile,
  PortfolioSnapshot,
} from "@prisma/client";

export * from "./portfolio-history";
