import { Header } from "@/components/header";
import { RecommendationsView } from "@/components/recommendations/recommendations-view";
import { getLastSync, getRecommendationsForUI } from "@/lib/server-data";

export default async function Page() {
  const [recommendations, lastSync] = await Promise.all([
    getRecommendationsForUI(),
    getLastSync(),
  ]);
  return (
    <>
      <Header title="Recomendaciones" subtitle="Historial cronológico" lastSync={lastSync} />
      <RecommendationsView recommendations={recommendations} />
    </>
  );
}
