import { Header } from "@/components/header";
import { HoldingsView } from "@/components/holdings/holdings-view";
import {
  getHoldingsForUI,
  getLastSync,
  getRiskHistory,
} from "@/lib/server-data";

export default async function Page() {
  const [holdings, history, lastSync] = await Promise.all([
    getHoldingsForUI(),
    getRiskHistory(30),
    getLastSync(),
  ]);
  return (
    <>
      <Header title="Holdings" subtitle="Posiciones y lotes" lastSync={lastSync} />
      <HoldingsView
        holdings={holdings}
        riskHistory={history.byAsset}
        latestRisk={history.latest}
      />
    </>
  );
}
