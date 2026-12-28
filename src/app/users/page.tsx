import { ModuleListPage } from "@/components/layout/module-list-page";
import { SpreadsheetModePage, spreadsheetModeActive } from "@/components/layout/spreadsheet-mode-page";
import { UsersAdminTabs } from "@/components/admin/users-admin-tabs";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { isInternalSheetAuthEnabled } from "@/lib/config/internal-sheet";
import { prisma } from "@/lib/db";
import { CreateUserForm } from "@/components/admin/create-user-form";
import { PORTAL_HOME_HREF } from "@/lib/config/product";

export default async function UsersPage() {
  if (spreadsheetModeActive() && isInternalSheetAuthEnabled()) {
    const session = await getSession();
    const isSuper = session?.roles.includes("SUPER_ADMIN");
    if (!isSuper) {
      redirect(PORTAL_HOME_HREF);
    }

    return (
      <ModuleListPage
        title="User & Role Management"
        description="Hanya admin yang dapat mengatur akses Gudang Cabang dan Gudang Utama."
      >
        <p className="mb-4 text-sm text-slate-600">
          Pilih user, lalu centang akses <strong>Gudang Cabang</strong> dan/atau <strong>Gudang Utama</strong>.
          Halaman ini hanya untuk admin.
        </p>
        <Suspense fallback={<p className="text-sm text-slate-500">Memuat…</p>}>
          <UsersAdminTabs currentUsername={session?.username ?? ""} />
        </Suspense>
      </ModuleListPage>
    );
  }

  if (spreadsheetModeActive()) {
    return <SpreadsheetModePage title="User & Role Management" />;
  }

  const users = await prisma.user.findMany({
    include: { userRoles: { include: { role: true } }, supplier: true },
    orderBy: { username: "asc" },
  });
  const roles = await prisma.role.findMany();
  const suppliers = await prisma.supplier.findMany();

  return (
    <ModuleListPage title="User & Role Management" description="Buat user supplier oleh admin — jangan hardcode password di production.">
      <CreateUserForm roles={roles} suppliers={suppliers} />
      <table className="mt-8 min-w-full text-sm border rounded-xl bg-white">
        <thead className="bg-slate-50 text-left">
          <tr>
            <th className="px-4 py-2">Username</th>
            <th className="px-4 py-2">Nama</th>
            <th className="px-4 py-2">Roles</th>
            <th className="px-4 py-2">Supplier</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-t">
              <td className="px-4 py-2">{u.username}</td>
              <td className="px-4 py-2">{u.fullName}</td>
              <td className="px-4 py-2">{u.userRoles.map((r) => r.role.code).join(", ")}</td>
              <td className="px-4 py-2">{u.supplier?.code ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ModuleListPage>
  );
}
