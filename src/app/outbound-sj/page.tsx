import { ModuleListPage } from "@/components/layout/module-list-page";
import { OutboundSjDocList } from "@/components/outbound-sj/outbound-sj-doc-list";
import { getSession } from "@/lib/auth/session";
import { canAccessOutboundCabang } from "@/lib/outbound-sj/access";
import { modulesForSession } from "@/lib/rbac/session-modules";
import { getPortalAudience } from "@/lib/portal/audience";

export default async function OutboundSjListPage() {
  const audience = await getPortalAudience();
  const session = await getSession();
  const mods = modulesForSession(session, audience);
  const canView = session && canAccessOutboundCabang(session.roles, mods);

  if (!canView) {
    return (
      <ModuleListPage title="Daftar Surat Keluar (SKUS)" description="Surat keluar gudang cabang.">
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Anda tidak punya akses modul surat keluar gudang cabang.
        </p>
      </ModuleListPage>
    );
  }

  return (
    <ModuleListPage
      title="Daftar Surat Keluar (SKUS)"
      description="Draft, antrian verifikasi, revisi gudang utama, dan SKUL. Persetujuan SKUL hanya di Pengecekkan Gudang Utama."
    >
      <OutboundSjDocList />
    </ModuleListPage>
  );
}
