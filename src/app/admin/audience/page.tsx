import { AdminHead, Panel } from "@/components/admin/ui";
import { AudiencePanel } from "@/components/admin/audience";
import { requireAdmin } from "@/lib/server/session";
import { getAudience } from "@/lib/server/audience";

export const metadata = { title: "Audience" };

export default async function AudiencePage() {
  await requireAdmin();
  const audience = await getAudience();
  return (
    <>
      <AdminHead title="Audience" sub="Fréquentation du site public et des pages de connexion et d'inscription." />
      <Panel>
        <AudiencePanel {...audience} />
      </Panel>
    </>
  );
}
