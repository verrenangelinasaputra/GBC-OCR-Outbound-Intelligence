import { ModuleListPage } from "@/components/layout/module-list-page";
import { OutboundSjDocumentDetail } from "@/components/outbound-sj/outbound-sj-document-detail";
import { OUTBOUND_SJ_STATUS_LABEL } from "@/lib/outbound-sj/status-label";
import { getSession } from "@/lib/auth/session";
import { canAccessOutboundCabang } from "@/lib/outbound-sj/access";
import { getOutboundSjDocument } from "@/lib/outbound-sj/sheet-store";
import { modulesForSession } from "@/lib/rbac/session-modules";
import { getPortalAudience } from "@/lib/portal/audience";
import { notFound } from "next/navigation";

export default async function OutboundSjDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const audience = await getPortalAudience();
  const session = await getSession();
  const mods = modulesForSession(session, audience);
  if (!session || !canAccessOutboundCabang(session.roles, mods)) {
    return (
      <ModuleListPage title="Surat Keluar (SKUS)" description="">
        <p className="text-sm text-amber-800">Tidak punya akses daftar surat keluar gudang cabang.</p>
      </ModuleListPage>
    );
  }

  let doc;
  try {
    doc = await getOutboundSjDocument(id);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Gagal memuat dokumen.";
    return (
      <ModuleListPage title="Surat Keluar (SKUS)" description="">
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{message}</p>
      </ModuleListPage>
    );
  }
  if (!doc) notFound();

  return (
    <ModuleListPage
      title={`Surat Keluar ${doc.noSj}`}
      description={OUTBOUND_SJ_STATUS_LABEL[doc.status] ?? doc.status}
    >
      <OutboundSjDocumentDetail
        doc={doc}
        mode="cabang"
        username={session.username}
        isSuperAdmin={session.roles.includes("SUPER_ADMIN")}
      />
    </ModuleListPage>
  );
}
