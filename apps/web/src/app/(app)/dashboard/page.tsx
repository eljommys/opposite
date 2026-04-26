import { Header } from "@/components/header";
import { I } from "@/components/icons";
import { Dashboard } from "@/components/dashboard/dashboard";
import {
  getActiveAlerts,
  getHoldingsForUI,
  getLastSync,
  getNewsForUI,
  getPortfolioDeltas,
  getRecommendationsForUI,
  getSparks,
} from "@/lib/server-data";

export default async function Page() {
  const [holdings, recommendations, news, alerts, sparks, deltas, lastSync] =
    await Promise.all([
      getHoldingsForUI(),
      getRecommendationsForUI(),
      getNewsForUI(),
      getActiveAlerts(),
      getSparks(24),
      getPortfolioDeltas(),
      getLastSync(),
    ]);

  return (
    <>
      <Header
        title="Dashboard"
        subtitle="Vista general de la cartera"
        lastSync={lastSync}
        right={
          alerts.length > 0 ? (
            <span className="pill warn">
              <I.Bell size={11} /> {alerts.length} alertas
            </span>
          ) : null
        }
      />
      <Dashboard
        holdings={holdings}
        recommendations={recommendations}
        news={news}
        alerts={alerts}
        sparks={sparks}
        deltas={deltas}
      />
    </>
  );
}
