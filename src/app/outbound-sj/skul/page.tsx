import { ModuleListPage } from "@/components/layout/module-list-page";
import { OutboundSjSkulList } from "@/components/outbound-sj/outbound-sj-skul-list";
import { getSession } from "@/lib/auth/session";
import { canAccessOutboundUtama } from "@/lib/outbound-sj/access";
import { modulesForSession } from "@/lib/rbac/session-modules";
import { getPortalAudience } from "@/lib/portal/audience";

export default async function OutboundSjSkulListPage() {
  const audience = await getPortalAudience();
  const session = await getSession();
  const mods = modulesForSession(session, audience);
  const canView = session && canAccessOutboundUtama(session.roles, mods);

  if (!canView) {
    return (
      <ModuleListPage title="Daftar Surat Keluar (SKUL)" description="Surat keluar yang sudah disetujui gudang utama.">
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Anda tidak punya akses daftar SKUL gudang utama.
        </p>
      </ModuleListPage>
    );
  }

  return (
    <ModuleListPage
      title="Daftar Surat Keluar (SKUL)"
      description="Surat keluar yang sudah dicek dan disetujui gudang utama menjadi SKUL."
    >
      <OutboundSjSkulList />
    </ModuleListPage>
  );
}
