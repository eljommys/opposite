import { prisma, AssetKind, PriceSource } from "../src/index";

const PROFILE_MD = `# Perfil de inversor

## Datos personales

- **Edad**: pendiente de entrevista
- **Residencia fiscal**: pendiente

## Asignación objetivo inicial

- **BTC**: 60%
- **Cash USD (Dubai)**: 30%
- **Cash EUR**: 10%

## Tolerancia al riesgo

Pendiente de entrevista inicial.

---

*Perfil semilla. Reemplazar tras entrevista o edición manual.*`;

async function main() {
  await prisma.profile.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, markdown: PROFILE_MD },
  });

  const seedAssets = [
    {
      symbol: "BTC",
      name: "Bitcoin",
      kind: AssetKind.crypto,
      priceSource: PriceSource.coinbase,
      priceSourceId: "BTC-USD",
      currency: "USD",
      targetPct: 60,
      tolerancePct: 5,
    },
    {
      symbol: "USD",
      name: "Cash USD (Dubai)",
      kind: AssetKind.cash,
      priceSource: PriceSource.manual,
      priceSourceId: null,
      manualValue: 0,
      currentPrice: 1,
      currency: "USD",
      targetPct: 30,
      tolerancePct: 5,
    },
    {
      symbol: "EUR",
      name: "Cash EUR",
      kind: AssetKind.cash,
      priceSource: PriceSource.coinbase,
      priceSourceId: "EUR-USD",
      manualValue: 0,
      currentPrice: 0,
      currency: "EUR",
      targetPct: 10,
      tolerancePct: 5,
    },
  ];

  for (const a of seedAssets) {
    await prisma.asset.upsert({
      where: { symbol: a.symbol },
      update: {},
      create: a,
    });
  }

  console.log("Seeded.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
