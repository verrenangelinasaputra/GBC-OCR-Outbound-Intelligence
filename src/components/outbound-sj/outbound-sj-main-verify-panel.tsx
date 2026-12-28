"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { SUPPLIER_GUDANG_WAREHOUSE_OPTIONS } from "@/lib/config/supplier-gudang";
import type { OutboundSjDocument, OutboundSjHeader, OutboundSjLine } from "@/lib/outbound-sj/types";

type SkulVariant = {
  skus: string;
  skuLengkap: string;
  namaInternalAccurate: string;
};

function headerFromDoc(doc: OutboundSjDocument): OutboundSjHeader {
  return {
    gudang: doc.gudang,
    tanggal: doc.tanggal,
    noSj: doc.noSj,
    noPo: doc.noPo,
    noKend: doc.noKend,
    kepada: doc.kepada,
    alamat: doc.alamat,
  };
}

export function OutboundSjMainVerifyPanel({
  doc,
  onLinesChange,
  onHeaderChange,
}: {
  doc: OutboundSjDocument;
  onLinesChange?: (lines: OutboundSjLine[]) => void;
  onHeaderChange?: (header: OutboundSjHeader) => void;
}) {
  const router = useRouter();
  const [header, setHeader] = useState<OutboundSjHeader>(() => headerFromDoc(doc));
  const [lines, setLines] = useState<OutboundSjLine[]>(() => doc.lines.map((l) => ({ ...l })));
  const [variants, setVariants] = useState<SkulVariant[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const skusCodes = useMemo(
    () => [...new Set(doc.lines.map((line) => line.skus?.trim() ?? "").filter(Boolean))],
    [doc.lines]
  );

  useEffect(() => {
    if (!skusCodes.length) return;
    let cancelled = false;
    void fetch(`/api/outbound-sj/skul-variants?skus=${encodeURIComponent(skusCodes.join(","))}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Gagal memuat nama SKUL.");
        if (!cancelled) setVariants(Array.isArray(data.variants) ? data.variants : []);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Gagal memuat nama SKUL.");
      });
    return () => {
      cancelled = true;
    };
  }, [skusCodes]);

  useEffect(() => {
    if (!variants.length) return;
    setLines((prev) =>
      prev.map((line) => {
        if (line.unavailable || line.skuLengkap?.trim()) return line;
        const options = variants.filter(
          (variant) => variant.skus.toLowerCase() === String(line.skus ?? "").trim().toLowerCase()
        );
        if (options.length !== 1) return line;
        const only = options[0]!;
        return { ...line, skuLengkap: only.skuLengkap, namaBarang: only.namaInternalAccurate };
      })
    );
  }, [variants]);

  useEffect(() => {
    onLinesChange?.(lines);
  }, [lines, onLinesChange]);

  useEffect(() => {
    onHeaderChange?.(header);
  }, [header, onHeaderChange]);

  function patchHeader(patch: Partial<OutboundSjHeader>) {
    setHeader((prev) => ({ ...prev, ...patch }));
  }

  function patchLine(index: number, patch: Partial<OutboundSjLine>) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  function selectSkulName(index: number, skuLengkap: string) {
    const variant = variants.find((item) => item.skuLengkap === skuLengkap);
    patchLine(index, {
      skuLengkap,
      namaBarang: variant?.namaInternalAccurate ?? lines[index]?.namaBarang,
    });
  }

  async function postDecision(decision: "approve" | "revise") {
    setLoading(true);
    setMessage("");
    setError("");
    if (decision === "approve") {
      const missing = lines.findIndex(
        (line) => !line.unavailable && !String(line.skuLengkap ?? "").trim()
      );
      if (missing >= 0) {
        setLoading(false);
        setError(`Pilih nama barang lengkap SKUL untuk baris ${missing + 1}.`);
        return;
      }
    }
    const payload = {
      decision,
      header,
      lines: lines.map((l, lineIndex) => ({
        lineIndex,
        unavailable: Boolean(l.unavailable),
        keterangan: l.keterangan,
        skuLengkap: l.skuLengkap,
        namaBarang: l.namaBarang,
      })),
    };
    const res = await fetch(`/api/outbound-sj/${doc.docId}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Gagal memproses.");
      return;
    }
    if (decision === "approve") {
      setMessage("Disetujui SKUL — gambar SKUL tersimpan di Drive dan spreadsheet diperbarui.");
      router.push(`/outbound-sj/skul/${doc.docId}`);
      router.refresh();
      return;
    }
    setMessage(
      "Revisi dikirim ke gudang asal — gambar ber-coret tersimpan di Drive. Gudang bisa perbaiki data lalu kirim ulang verifikasi."
    );
    router.push("/outbound-sj/verify");
    router.refresh();
  }

  return (
    <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
      <h2 className="text-sm font-semibold text-slate-900">Pengecekan gudang utama</h2>
      <p className="mt-1 text-xs text-slate-600">
        SKUS memakai nama keluarga. Pilih nama lengkap SKUL, lalu setujui. Setelah disetujui, gambar menjadi{" "}
        <strong>SURAT KELUAR</strong> dengan nama lengkap SKUL. Gudang utama juga bisa merevisi gudang, No. PO, alamat,
        dan data header lain, lalu kirim revisi ke gudang cabang.
      </p>
      <div className="mt-4 grid gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-2">
        <label className="block text-xs text-slate-600">
          Gudang
          <select
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
            value={header.gudang}
            onChange={(e) => patchHeader({ gudang: e.target.value })}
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
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
            value={header.tanggal}
            onChange={(e) => patchHeader({ tanggal: e.target.value })}
          />
        </label>
        <label className="block text-xs text-slate-600">
          No. Surat Keluar
          <input
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
            value={header.noSj}
            onChange={(e) => patchHeader({ noSj: e.target.value })}
          />
        </label>
        <label className="block text-xs text-slate-600">
          No. PO
          <input
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
            value={header.noPo}
            onChange={(e) => patchHeader({ noPo: e.target.value })}
          />
        </label>
        <label className="block text-xs text-slate-600">
          No. Kendaraan
          <input
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
            value={header.noKend}
            onChange={(e) => patchHeader({ noKend: e.target.value })}
          />
        </label>
        <label className="block text-xs text-slate-600">
          Kepada Yth
          <input
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
            value={header.kepada}
            onChange={(e) => patchHeader({ kepada: e.target.value })}
          />
        </label>
        <label className="block text-xs text-slate-600 sm:col-span-2">
          Alamat
          <textarea
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
            rows={2}
            value={header.alamat}
            onChange={(e) => patchHeader({ alamat: e.target.value })}
          />
        </label>
      </div>
      <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-600">
            <tr>
              <th className="px-2 py-2">#</th>
              <th className="px-2 py-2">Nama SKUS</th>
              <th className="px-2 py-2">Nama lengkap SKUL</th>
              <th className="px-2 py-2">Jumlah</th>
              <th className="px-2 py-2">Tidak tersedia</th>
              <th className="px-2 py-2">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lines.map((line, i) => {
              const options = variants.filter(
                (variant) => variant.skus.toLowerCase() === String(line.skus ?? "").trim().toLowerCase()
              );
              return (
                <tr key={i} className={line.unavailable ? "bg-red-50/60" : undefined}>
                  <td className="px-2 py-2 text-slate-500">{i + 1}</td>
                  <td className="px-2 py-2">{doc.lines[i]?.namaBarang || "—"}</td>
                  <td className="px-2 py-2">
                    {line.unavailable ? (
                      "Tidak tersedia"
                    ) : (
                      <select
                        className="w-full min-w-[16rem] rounded border border-slate-300 px-2 py-1 text-sm"
                        value={line.skuLengkap ?? ""}
                        onChange={(e) => selectSkulName(i, e.target.value)}
                      >
                        <option value="">Pilih nama lengkap SKUL</option>
                        {options.map((option) => (
                          <option key={option.skuLengkap} value={option.skuLengkap}>
                            {option.namaInternalAccurate} ({option.skuLengkap})
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">{line.jumlah || "—"}</td>
                  <td className="px-2 py-2">
                    <input
                      type="checkbox"
                      checked={Boolean(line.unavailable)}
                      onChange={(e) => patchLine(i, { unavailable: e.target.checked })}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      className="w-full min-w-[12rem] rounded border border-slate-300 px-2 py-1 text-sm"
                      value={line.keterangan}
                      placeholder={line.unavailable ? "Wajib: alasan tidak tersedia" : "Opsional"}
                      onChange={(e) => patchLine(i, { keterangan: e.target.value })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={loading}
          onClick={() => void postDecision("approve")}
          className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
        >
          Setujui → SKUL
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => void postDecision("revise")}
          className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
        >
          Kirim revisi ke gudang
        </button>
      </div>
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      {message ? <p className="mt-2 text-sm text-slate-700">{message}</p> : null}
    </section>
  );
}
