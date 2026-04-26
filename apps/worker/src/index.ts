import cron from "node-cron";
import { PriceSource, RecoTrigger } from "@opposite/db";
import { refreshPrices } from "./jobs/refresh-prices.js";
import { checkRebalance } from "./jobs/check-rebalance.js";
import { refreshNews } from "./jobs/refresh-news.js";
import { runRecommendation } from "./jobs/run-recommendation.js";
import { dailySnapshot } from "./jobs/daily-snapshot.js";

const TZ = process.env.TZ ?? "Europe/Madrid";

async function safe(name: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.error(`[${name}] failed:`, e);
  }
}

console.log("[worker] starting, tz=" + TZ);

// Crypto every 5 min
cron.schedule(
  "*/5 * * * *",
  () =>
    safe("prices:crypto", async () => {
      await refreshPrices([PriceSource.coinbase]);
      await checkRebalance();
    }),
  { timezone: TZ },
);

// Equity + metals every 15 min
cron.schedule(
  "*/15 * * * *",
  () =>
    safe("prices:slow", async () => {
      await refreshPrices([PriceSource.metalsdev, PriceSource.yahoo]);
      await checkRebalance();
    }),
  { timezone: TZ },
);

// News hourly
cron.schedule("0 * * * *", () => safe("news", refreshNews), { timezone: TZ });

// Daily recommendation 08:00 Europe/Madrid
cron.schedule(
  "0 8 * * *",
  () => safe("reco", () => runRecommendation(RecoTrigger.cron)),
  { timezone: TZ },
);

// Daily portfolio snapshot 23:55 Europe/Madrid (close-of-day capture).
cron.schedule(
  "55 23 * * *",
  () => safe("snapshot", dailySnapshot),
  { timezone: TZ },
);

// Run an initial pass after boot so cold starts have data.
void (async () => {
  await safe("boot:prices", () => refreshPrices());
  await safe("boot:rebalance", checkRebalance);
  await safe("boot:news", refreshNews);
  await safe("boot:snapshot", dailySnapshot);
})();

process.on("SIGTERM", () => {
  console.log("[worker] SIGTERM received");
  process.exit(0);
});
