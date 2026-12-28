"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { OutboundSjStatusBadge } from "@/components/outbound-sj/outbound-sj-status-badge";
import type { OutboundSjDocument } from "@/lib/outbound-sj/types";

export function OutboundSjVerifyList() {
  const [docs, setDocs] = useState<OutboundSjDocument[]>([]);
  const [revisions, setRevisions] = useState<OutboundSjDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/outbound-sj?scope=utama");
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Gagal memuat.");
      return;
    }
    const list = (data.documents ?? []) as OutboundSjDocument[];
    setDocs(list.filter((doc) => doc.status === "SKUS_SUBMITTED"));
    setRevisions(list.filter((doc) => doc.status === "SKUS_REVISION_REQUESTED"));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      {loading && <p className="text-sm text-slate-500">Memuat antrian verifikasi…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && docs.length === 0 && (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
          Tidak ada SKUS menunggu verifikasi gudang utama.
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
                {doc.gudang} · {doc.tanggal} · oleh {doc.createdBy}
              </p>
            </div>
            <Link href={`/outbound-sj/verify/${doc.docId}`} className="text-sm font-medium text-blue-600 hover:underline">
              Buka & verifikasi →
            </Link>
          </li>
        ))}
      </ul>
      {!loading && revisions.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-800">Revisi dikirim ke gudang asal</h2>
          <ul className="divide-y divide-amber-100 rounded-xl border border-amber-200 bg-amber-50/40">
            {revisions.map((doc) => (
              <li key={doc.docId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-slate-900">
                      {doc.noSj} · {doc.kepada}
                    </p>
                    <OutboundSjStatusBadge status={doc.status} revisionCount={doc.revisionCount || 1} />
                  </div>
                  <p className="text-xs text-slate-500">
                    {doc.gudang} · {doc.tanggal}
                  </p>
                </div>
                <Link href={`/outbound-sj/verify/${doc.docId}`} className="text-sm font-medium text-blue-600 hover:underline">
                  Buka hasil revisi →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}