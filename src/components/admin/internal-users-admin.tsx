"use client";

import { useCallback, useEffect, useState } from "react";
import type { AppModule } from "@/lib/rbac/modules";
import { portalModulesFromCells } from "@/lib/rbac/portal-module-access";
import { SUPPLIER_GUDANG_WAREHOUSE_OPTIONS } from "@/lib/config/supplier-gudang";
import { StatusBadge } from "@/components/ui/status-badge";

type AdminUser = {
  username: string;
  fullName: string;
  email: string;
  phone: string;
  gudang: string;
  roles: string[];
  status: string;
  allowedModules: AppModule[];
  allowedModulesGudang: AppModule[];
  allowedModulesCustomer: AppModule[];
  createdAt: string;
};

function parseGudangList(gudang: string): string[] {
  return gudang
    .split(/[;|]/)
    .map((g) => g.trim())
    .filter(Boolean);
}

function userPortalAccess(u: AdminUser) {
  return portalModulesFromCells({
    legacy: u.allowedModules,
    gudang: u.allowedModulesGudang,
    customer: u.allowedModulesCustomer,
  });
}

function hasCabangAccess(modules: AppModule[]): boolean {
  return modules.includes("sku_mapping") || modules.includes("outbound_sj");
}

function hasUtamaAccess(modules: AppModule[]): boolean {
  return modules.includes("outbound_sj_verify");
}

function modulesFromSectionAccess(cabang: boolean, utama: boolean): AppModule[] {
  const modules: AppModule[] = [];
  if (cabang) modules.push("sku_mapping", "outbound_sj");
  if (utama) modules.push("outbound_sj_verify");
  return modules;
}

function isAdminUser(u: AdminUser): boolean {
  return u.roles.includes("SUPER_ADMIN");
}

export function InternalUsersAdmin({ currentUsername = "" }: { currentUsername?: string }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editingAdmin, setEditingAdmin] = useState(false);
  const [draftGudang, setDraftGudang] = useState<string[]>([]);
  const [draftCabang, setDraftCabang] = useState(false);
  const [draftUtama, setDraftUtama] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/internal-users");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat");
      setUsers(data.users ?? []);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Gagal memuat");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(u: AdminUser) {
    setEditing(u.username);
    setEditingAdmin(isAdminUser(u));
    setDraftGudang(parseGudangList(u.gudang));
    const access = portalModulesFromCells({
      legacy: u.allowedModules,
      gudang: u.allowedModulesGudang,
      customer: u.allowedModulesCustomer,
    });
    setDraftCabang(hasCabangAccess(access.gudang));
    setDraftUtama(hasUtamaAccess(access.gudang));
    setMessage(null);
  }

  async function deleteUser(username: string, fullName: string) {
    const self = currentUsername.trim().toLowerCase() === username.trim().toLowerCase();
    if (self) {
      setMessage("Anda tidak bisa menghapus akun sendiri.");
      return;
    }
    if (
      !window.confirm(
        `Hapus akun ${fullName} (@${username}) dari spreadsheet? Username bisa dipakai daftar ulang.`
      )
    ) {
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/internal-users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus");
      if (editing === username) {
        setEditing(null);
        setEditingAdmin(false);
      }
      setMessage(`Akun @${username} dihapus.`);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Gagal menghapus");
    } finally {
      setSaving(false);
    }
  }

  async function patchUser(username: string, body: Record<string, unknown>) {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/internal-users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, ...body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal simpan");
      setMessage("Perubahan tersimpan.");
      setEditing(null);
      setEditingAdmin(false);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Gagal simpan");
    } finally {
      setSaving(false);
    }
  }

  const pending = users.filter((u) => u.status === "PENDING_APPROVAL");
  const others = users.filter((u) => u.status !== "PENDING_APPROVAL");

  if (loading) {
    return <p className="text-sm text-slate-500">Memuat daftar user…</p>;
  }

  return (
    <div className="space-y-8">
      {message ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-800">{message}</p>
      ) : null}

      {pending.length > 0 ? (
        <section>
          <h2 className="text-base font-semibold text-amber-900">Menunggu persetujuan ({pending.length})</h2>
          <ul className="mt-3 space-y-3">
            {pending.map((u) => (
              <li key={u.username} className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-slate-900">
                      {u.fullName} <span className="text-slate-500">@{u.username}</span>
                    </p>
                    <p className="text-slate-600">{u.email} · {u.phone}</p>
                    <p className="text-slate-600">Gudang (daftar): {u.gudang || "—"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                      onClick={() => void patchUser(u.username, { status: "ACTIVE" })}
                    >
                      Setujui
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                      onClick={() => void patchUser(u.username, { status: "REJECTED" })}
                    >
                      Tolak
                    </button>
                    <button
                      type="button"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                      onClick={() => startEdit(u)}
                    >
                      Atur akses gudang
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                      onClick={() => void deleteUser(u.username, u.fullName)}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 className="text-base font-semibold text-slate-900">Semua akun internal</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">User</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Gudang</th>
                <th className="px-3 py-2">Gudang Cabang</th>
                <th className="px-3 py-2">Gudang Utama</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...pending, ...others].map((u) => {
                const access = userPortalAccess(u);
                return (
                <tr key={u.username}>
                  <td className="px-3 py-2">
                    <p className="font-medium">{u.fullName}</p>
                    <p className="text-xs text-slate-500">@{u.username}</p>
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge
                      label={u.status.replace(/_/g, " ")}
                      tone={
                        u.status === "ACTIVE"
                          ? "success"
                          : u.status === "PENDING_APPROVAL"
                            ? "warning"
                            : "danger"
                      }
                    />
                  </td>
                  <td className="px-3 py-2 text-xs">{u.gudang || "—"}</td>
                  <td className="px-3 py-2 text-xs text-slate-600">
                    {isAdminUser(u) ? "Semua" : hasCabangAccess(access.gudang) ? "Ya" : "Tidak"}
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">
                    {isAdminUser(u) ? "Semua" : hasUtamaAccess(access.gudang) ? "Ya" : "Tidak"}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        className="text-blue-600 hover:underline"
                        onClick={() => startEdit(u)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        className="text-red-600 hover:underline disabled:opacity-50"
                        onClick={() => void deleteUser(u.username, u.fullName)}
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-5 shadow-lg">
            <h3 className="text-lg font-medium">Atur: @{editing}</h3>
            <p className="mt-1 text-xs text-slate-500">
              {editingAdmin
                ? "Akun admin selalu punya akses Gudang Cabang, Gudang Utama, dan User & Role Management."
                : "Atur akses Gudang Cabang dan/atau Gudang Utama. Nama gudang hanya untuk filter data."}
            </p>

            <fieldset className="mt-4 rounded-lg border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold text-slate-900">Akses section</legend>
              <div className="mt-2 space-y-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={editingAdmin || draftCabang}
                    disabled={editingAdmin}
                    onChange={(e) => setDraftCabang(e.target.checked)}
                  />
                  Gudang Cabang — Rekap SKUS, Buat Surat Keluar, Daftar Surat Keluar (SKUS)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={editingAdmin || draftUtama}
                    disabled={editingAdmin}
                    onChange={(e) => setDraftUtama(e.target.checked)}
                  />
                  Gudang Utama — Pengecekkan Gudang Utama, Daftar Surat Keluar (SKUL)
                </label>
              </div>
              <p className="mt-3 text-xs text-slate-500">Nama gudang (filter data)</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {SUPPLIER_GUDANG_WAREHOUSE_OPTIONS.map((g) => (
                  <label key={g} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={draftGudang.includes(g)}
                      onChange={(e) => {
                        setDraftGudang((prev) =>
                          e.target.checked ? [...prev, g] : prev.filter((x) => x !== g)
                        );
                      }}
                    />
                    {g}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm"
                onClick={() => {
                  setEditing(null);
                  setEditingAdmin(false);
                }}
                disabled={saving}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  saving ||
                  editingAdmin ||
                  (!draftCabang && !draftUtama) ||
                  draftGudang.length === 0
                }
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                onClick={() =>
                  void patchUser(editing, {
                    gudang: draftGudang,
                    allowedModulesGudang: modulesFromSectionAccess(draftCabang, draftUtama),
                    allowedModulesCustomer: [],
                    status: "ACTIVE",
                  })
                }
              >
                {saving ? "Menyimpan…" : "Simpan & aktifkan"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
