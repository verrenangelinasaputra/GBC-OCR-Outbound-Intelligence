"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  OUTBOUND_SJ_LIST_STATUS_LABEL,
  OutboundSjStatusBadge,
} from "@/components/outbound-sj/outbound-sj-status-badge";
import type { OutboundSjDocument, OutboundSjStatus } from "@/lib/outbound-sj/types";

const FILTER_OPTIONS: { value: "ALL" | OutboundSjStatus; label: string }[] = [
  { value: "ALL", label: "Semua status" },
  { value: "SKUS_DRAFT", label: OUTBOUND_SJ_LIST_STATUS_LABEL.SKUS_DRAFT },
  { value: "SKUS_SUBMITTED", label: OUTBOUND_SJ_LIST_STATUS_LABEL.SKUS_SUBMITTED },
  { value: "SKUS_REVISION_REQUESTED", label: OUTBOUND_SJ_LIST_STATUS_LABEL.SKUS_REVISION_REQUESTED },
  { value: "SKUL", label: OUTBOUND_SJ_LIST_STATUS_LABEL.SKUL },
];

export function OutboundSjDocList() {
  const [docs, setDocs] = useState<OutboundSjDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | OutboundSjStatus>("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/outbound-sj?scope=all");
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Gagal memuat.");
      return;
    }
    const list = (data.documents ?? []) as OutboundSjDocument[];
    const rank = (status: OutboundSjStatus) =>
      status === "SKUS_REVISION_REQUESTED" ? 0 : status === "SKUS_SUBMITTED" ? 1 : status === "SKUS_DRAFT" ? 2 : 3;
    setDocs([...list].sort((a, b) => rank(a.status) - rank(b.status) || b.createdAt.localeCompare(a.createdAt)));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleDocs = useMemo(
    () => (statusFilter === "ALL" ? docs : docs.filter((doc) => doc.status === statusFilter)),
    [docs, statusFilter]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Filter status</span>
          <select
            className="min-w-[16rem] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | OutboundSjStatus)}
          >
            {FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        {!loading ? (
          <p className="pb-2 text-sm text-slate-500">
            {visibleDocs.length} dari {docs.length} surat
          </p>
        ) : null}
      </div>
      {loading && <p className="text-sm text-slate-500">Memuat daftar surat keluar…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && docs.length === 0 && (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
          Belum ada surat keluar.
        </p>
      )}
      {!loading && docs.length > 0 && visibleDocs.length === 0 && (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
          Tidak ada surat dengan status ini.
        </p>
      )}
      {visibleDocs.length > 0 ? (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {visibleDocs.map((doc) => (
            <li key={doc.docId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-slate-900">
                    {doc.noSj} · {doc.kepada}
                  </p>
                  <OutboundSjStatusBadge status={doc.status} revisionCount={doc.revisionCount} />
                </div>
                <p className="text-xs text-slate-500">
                  {doc.gudang} · {doc.tanggal} · oleh {doc.createdBy}
                </p>
              </div>
              <Link href={`/outbound-sj/${doc.docId}`} className="text-sm font-medium text-blue-600 hover:underline">
                {doc.status === "SKUS_REVISION_REQUESTED" ? "Buka revisi →" : "Buka →"}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
