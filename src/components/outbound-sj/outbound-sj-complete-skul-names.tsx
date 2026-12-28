"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { OutboundSjDocument, OutboundSjLine } from "@/lib/outbound-sj/types";

type SkulVariant = {
  skus: string;
  skuLengkap: string;
  namaInternalAccurate: string;
};

export function OutboundSjCompleteSkulNames({ doc }: { doc: OutboundSjDocument }) {
  const router = useRouter();
  const [lines, setLines] = useState<OutboundSjLine[]>(() => doc.lines.map((line) => ({ ...line })));
  const [variants, setVariants] = useState<SkulVariant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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

  function patchLine(index: number, skuLengkap: string) {
    const variant = variants.find((item) => item.skuLengkap === skuLengkap);
    setLines((prev) =>
      prev.map((line, i) =>
        i === index
          ? {
              ...line,
              skuLengkap,
              namaBarang: variant?.namaInternalAccurate ?? line.namaBarang,
            }
          : line
      )
    );
  }

  async function save() {
    setLoading(true);
    setError("");
    setMessage("");
    const res = await fetch(`/api/outbound-sj/${doc.docId}/complete-skul`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lines: lines.map((line, lineIndex) => ({
          lineIndex,
          skuLengkap: line.skuLengkap,
          namaBarang: line.namaBarang,
        })),
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Gagal menyimpan nama SKUL.");
      return;
    }
    setMessage("Nama barang SKUL lengkap tersimpan. Gambar SURAT KELUAR diperbarui di Drive.");
    router.refresh();
  }

  return (
    <section className="rounded-xl border border-green-200 bg-green-50/50 p-4">
      <h2 className="text-sm font-semibold text-slate-900">Lengkapi nama barang SKUL</h2>
      <p className="mt-1 text-xs text-slate-600">
        SKUS memakai nama keluarga. Setelah disetujui, Surat Keluar memakai nama lengkap dari REKAP SKUL.
      </p>
      <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-600">
            <tr>
              <th className="px-2 py-2">#</th>
              <th className="px-2 py-2">Nama SKUS</th>
              <th className="px-2 py-2">Nama lengkap SKUL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lines.map((line, i) => {
              const options = variants.filter(
                (variant) => variant.skus.toLowerCase() === String(line.skus ?? "").trim().toLowerCase()
              );
              return (
                <tr key={i}>
                  <td className="px-2 py-2 text-slate-500">{i + 1}</td>
                  <td className="px-2 py-2">{doc.lines[i]?.namaBarang || "—"}</td>
                  <td className="px-2 py-2">
                    {line.unavailable ? (
                      "Tidak tersedia"
                    ) : (
                      <select
                        className="w-full min-w-[16rem] rounded border border-slate-300 px-2 py-1 text-sm"
                        value={line.skuLengkap ?? ""}
                        onChange={(e) => patchLine(i, e.target.value)}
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
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        disabled={loading}
        onClick={() => void save()}
        className="mt-4 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
      >
        Simpan nama SKUL dan perbarui gambar
      </button>
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      {message ? <p className="mt-2 text-sm text-slate-700">{message}</p> : null}
    </section>
  );
}
