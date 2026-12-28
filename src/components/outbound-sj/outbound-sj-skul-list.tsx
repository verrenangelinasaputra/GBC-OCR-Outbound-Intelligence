"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { OutboundSjStatusBadge } from "@/components/outbound-sj/outbound-sj-status-badge";
import type { OutboundSjDocument } from "@/lib/outbound-sj/types";

export function OutboundSjSkulList() {
  const [docs, setDocs] = useState<OutboundSjDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/outbound-sj?scope=skul");
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Gagal memuat.");
      return;
    }
    const list = (data.documents ?? []) as OutboundSjDocument[];
    setDocs(
      [...list].sort(
        (a, b) => (b.verifiedAt || b.createdAt).localeCompare(a.verifiedAt || a.createdAt)
      )
    );
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      {loading && <p className="text-sm text-slate-500">Memuat daftar SKUL…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && docs.length === 0 && (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
          Belum ada surat keluar yang disetujui menjadi SKUL.
        </p>
      )}
      <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {docs.map((doc) => (
          <li key={doc.docId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-slate-900">
                  {doc.noSj} · {doc.kepada}
                </p>
                <OutboundSjStatusBadge status={doc.status} />
              </div>
              <p className="text-xs text-slate-500">
                {doc.gudang} · {doc.tanggal} · disetujui {doc.verifiedBy || "—"}
                {doc.verifiedAt ? ` · ${doc.verifiedAt.slice(0, 10)}` : ""}
              </p>
            </div>
            <Link
              href={`/outbound-sj/skul/${doc.docId}`}
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              Buka SKUL →
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
