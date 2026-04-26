import { upsertSnapshot } from "@opposite/db";

export async function dailySnapshot(): Promise<void> {
  const point = await upsertSnapshot(new Date());
  console.log(
    `[snapshot] saved ${point.date.toISOString().slice(0, 10)} total=${point.totalValue.toFixed(2)}`,
  );
}
