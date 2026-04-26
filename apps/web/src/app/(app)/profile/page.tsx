import { Header } from "@/components/header";
import { ProfileView } from "@/components/profile/profile-view";
import { getLastSync, getProfileMarkdown } from "@/lib/server-data";

export default async function Page() {
  const [profile, lastSync] = await Promise.all([
    getProfileMarkdown(),
    getLastSync(),
  ]);
  return (
    <>
      <Header
        title="Perfil de inversor"
        subtitle="Definición de criterios para recomendaciones"
        lastSync={lastSync}
      />
      <ProfileView profile={profile} />
    </>
  );
}
