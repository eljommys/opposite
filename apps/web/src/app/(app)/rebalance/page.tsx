import { Header } from "@/components/header";
import { RebalanceView } from "@/components/rebalance/rebalance-view";
import { getHoldingsForUI, getLastSync } from "@/lib/server-data";

export default async function Page() {
  const [holdings, lastSync] = await Promise.all([
    getHoldingsForUI(),
    getLastSync(),
  ]);
  return (
    <>
      <Header
        title="Rebalance manual"
        subtitle="Ajustar targets sin AI"
        lastSync={lastSync}
      />
      <RebalanceView holdings={holdings} />
    </>
  );
}
