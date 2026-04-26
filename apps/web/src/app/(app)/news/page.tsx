import { Header } from "@/components/header";
import { NewsView } from "@/components/news/news-view";
import { getLastSync, getNewsForUI } from "@/lib/server-data";

export default async function Page() {
  const [news, lastSync] = await Promise.all([
    getNewsForUI(),
    getLastSync(),
  ]);
  return (
    <>
      <Header title="Noticias" subtitle="Feed filtrable por asset" lastSync={lastSync} />
      <NewsView news={news} />
    </>
  );
}
