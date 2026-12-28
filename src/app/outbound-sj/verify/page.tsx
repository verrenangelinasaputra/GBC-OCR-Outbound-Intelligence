import { ModuleListPage } from "@/components/layout/module-list-page";
import { OutboundSjVerifyList } from "@/components/outbound-sj/outbound-sj-verify-list";
import { getSession } from "@/lib/auth/session";
import { canAccessOutboundUtama } from "@/lib/outbound-sj/access";
import { modulesForSession } from "@/lib/rbac/session-modules";
import { getPortalAudience } from "@/lib/portal/audience";

export default async function OutboundSjVerifyPage() {
  const audience = await getPortalAudience();
  const session = await getSession();
  const mods = modulesForSession(session, audience);
  const canView = session && canAccessOutboundUtama(session.roles, mods);

  if (!canView) {
    return (
      <ModuleListPage title="Pengecekkan Gudang Utama" description="Verifikasi SKUS → SKUL.">
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Anda tidak punya akses verifikasi gudang utama.
        </p>
      </ModuleListPage>
    );
  }

  return (
    <ModuleListPage
      title="Pengecekkan Gudang Utama"
      description="Antrian surat keluar SKUS menunggu disetujui dan dikonversi ke SKUL."
    >
      <p className="mb-4 text-sm text-slate-600">
        Surat yang sudah disetujui ada di{" "}
        <a href="/outbound-sj/skul" className="font-medium text-blue-600 hover:underline">
          Daftar Surat Keluar (SKUL)
        </a>
        .
      </p>
      <OutboundSjVerifyList />
    </ModuleListPage>
  );
}
