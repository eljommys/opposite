import { Header } from "@/components/header";
import { SettingsView } from "@/components/settings/settings-view";
import { getLastSync } from "@/lib/server-data";

export default async function Page() {
  const lastSync = await getLastSync();
  return (
    <>
      <Header title="Settings" subtitle="Preferencias del panel" lastSync={lastSync} />
      <SettingsView />
    </>
  );
}
