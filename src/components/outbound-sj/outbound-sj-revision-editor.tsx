"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SUPPLIER_GUDANG_WAREHOUSE_OPTIONS } from "@/lib/config/supplier-gudang";
import { calculateOutboundSjJumlah, withCalculatedOutboundSjJumlah } from "@/lib/outbound-sj/qty";
import type { OutboundSjDocument, OutboundSjHeader, OutboundSjLine } from "@/lib/outbound-sj/types";

export function OutboundSjRevisionEditor({ doc }: { doc: OutboundSjDocument }) {
  const router = useRouter();
  const [header, setHeader] = useState<OutboundSjHeader>({
    gudang: doc.gudang,
    tanggal: doc.tanggal,
    noSj: doc.noSj,
    noPo: doc.noPo,
    noKend: doc.noKend,
    kepada: doc.kepada,
    alamat: doc.alamat,
  });
  const [lines, setLines] = useState<OutboundSjLine[]>(() =>
    doc.lines.map((l) => withCalculatedOutboundSjJumlah({ ...l, unavailable: false }))
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function patchLine(index: number, patch: Partial<OutboundSjLine>) {
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== index) return l;
        const next = { ...l, ...patch };
        if (patch.banyaknya !== undefined || patch.isi !== undefined) {
          next.jumlah = calculateOutboundSjJumlah(next.banyaknya, next.isi);
        }
        return next;
      })
    );
  }

  async function saveAndResubmit() {
    setLoading(true);
    setMessage("");
    setError("");
    const patchRes = await fetch(`/api/outbound-sj/${doc.docId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...header, lines }),
    });
    const patchData = await patchRes.json();
    if (!patchRes.ok) {
      setLoading(false);
      setError(patchData.error ?? "Gagal menyimpan perubahan.");
      return;
    }
    const submitRes = await fetch(`/api/outbound-sj/${doc.docId}/submit`, { method: "POST" });
    const submitData = await submitRes.json();
    setLoading(false);
    if (!submitRes.ok) {
      setError(submitData.error ?? "Gagal kirim ulang.");
      return;
    }
    setMessage("Perubahan disimpan dan dikirim ulang ke verifikasi gudang utama.");
    router.refresh();
  }

  return (
    <section className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
      <h2 className="text-sm font-semibold text-amber-950">Revisi dari gudang utama</h2>
      <p className="mt-1 text-xs text-amber-900/90">
        Sesuaikan gudang, No. PO, alamat, barang, atau jumlah sesuai catatan revisi, lalu kirim ulang. Gambar SKUS baru
        akan dibuat saat kirim.
      </p>
      {doc.revisionDriveUrl ? (
        <a
          href={doc.revisionDriveUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block text-sm text-blue-700 hover:underline"
        >
          Lihat gambar revisi (coret) di Drive
        </a>
      ) : null}
      <div className="mt-3 grid gap-3 rounded-lg border border-amber-100 bg-white p-3 sm:grid-cols-2">
        <label className="block text-xs text-slate-600">
          Gudang
          <select
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
            value={header.gudang}
            onChange={(e) => setHeader((prev) => ({ ...prev, gudang: e.target.value }))}
          >
            {SUPPLIER_GUDANG_WAREHOUSE_OPTIONS.map((gudang) => (
              <option key={gudang} value={gudang}>
                {gudang}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-slate-600">
          Tanggal
          <input
            type="date"
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
            value={header.tanggal}
            onChange={(e) => setHeader((prev) => ({ ...prev, tanggal: e.target.value }))}
          />
        </label>
        <label className="block text-xs text-slate-600">
          No. Surat Keluar
          <input
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
            value={header.noSj}
            onChange={(e) => setHeader((prev) => ({ ...prev, noSj: e.target.value }))}
          />
        </label>
        <label className="block text-xs text-slate-600">
          No. PO
          <input
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
            value={header.noPo}
            onChange={(e) => setHeader((prev) => ({ ...prev, noPo: e.target.value }))}
          />
        </label>
        <label className="block text-xs text-slate-600">
          No. Kendaraan
          <input
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
            value={header.noKend}
            onChange={(e) => setHeader((prev) => ({ ...prev, noKend: e.target.value }))}
          />
        </label>
        <label className="block text-xs text-slate-600">
          Kepada Yth
          <input
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
            value={header.kepada}
            onChange={(e) => setHeader((prev) => ({ ...prev, kepada: e.target.value }))}
          />
        </label>
        <label className="block text-xs text-slate-600 sm:col-span-2">
          Alamat
          <textarea
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
            rows={2}
            value={header.alamat}
            onChange={(e) => setHeader((prev) => ({ ...prev, alamat: e.target.value }))}
          />
        </label>
      </div>
      <ul className="mt-3 space-y-3">
        {lines.map((line, i) => (
          <li key={i} className="rounded-lg border border-amber-100 bg-white p-3 text-sm">
            <p className="font-medium text-slate-900">{line.namaBarang || `Baris ${i + 1}`}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <label className="block text-xs text-slate-600">
                Banyaknya
                <input
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
                  value={line.banyaknya}
                  placeholder="Contoh: 120 DUS"
                  onChange={(e) => patchLine(i, { banyaknya: e.target.value })}
                />
              </label>
              <label className="block text-xs text-slate-600">
                Isi
                <input
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
                  value={line.isi}
                  placeholder="Contoh: 30 PCS"
                  onChange={(e) => patchLine(i, { isi: e.target.value })}
                />
              </label>
              <label className="block text-xs text-slate-600">
                Jumlah
                <input
                  className="mt-1 w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 text-slate-700"
                  value={line.jumlah}
                  placeholder="banyaknya × isi"
                  readOnly
                />
              </label>
              <label className="block text-xs text-slate-600">
                Keterangan
                <input
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
                  value={line.keterangan}
                  onChange={(e) => patchLine(i, { keterangan: e.target.value })}
                />
              </label>
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={loading}
        onClick={() => void saveAndResubmit()}
        className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        Simpan & kirim ulang verifikasi
      </button>
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      {message ? <p className="mt-2 text-sm text-slate-700">{message}</p> : null}
    </section>
  );
}