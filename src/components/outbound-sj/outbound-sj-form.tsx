"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { calculateOutboundSjJumlah } from "@/lib/outbound-sj/qty";
import type { OutboundSjLine } from "@/lib/outbound-sj/types";
import type { SkuMasterRekapSkusRow } from "@/lib/sku-master/types";
import { SUPPLIER_GUDANG_WAREHOUSE_OPTIONS } from "@/lib/config/supplier-gudang";

const emptyLine = (): OutboundSjLine => ({
  banyaknya: "",
  isi: "",
  namaBarang: "",
  jumlah: "",
  keterangan: "",
  skuLengkap: "",
  skus: "",
});

export function OutboundSjForm() {
  const router = useRouter();
  const [gudang, setGudang] = useState<string>(SUPPLIER_GUDANG_WAREHOUSE_OPTIONS[0] ?? "");
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [noSj, setNoSj] = useState("");
  const [noPo, setNoPo] = useState("");
  const [noKend, setNoKend] = useState("");
  const [kepada, setKepada] = useState("");
  const [alamat, setAlamat] = useState("");
  const [lines, setLines] = useState<OutboundSjLine[]>([emptyLine()]);
  const [catalog, setCatalog] = useState<SkuMasterRekapSkusRow[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadCatalog() {
      setCatalogLoading(true);
      setCatalogError("");
      try {
        const res = await fetch("/api/outbound-sj/products");
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setCatalog([]);
          setCatalogError(data.error ?? "Gagal memuat katalog Rekap SKUS.");
          return;
        }
        setCatalog(Array.isArray(data.products) ? data.products : []);
      } catch {
        if (!cancelled) {
          setCatalog([]);
          setCatalogError("Gagal memuat katalog Rekap SKUS.");
        }
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    }
    void loadCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const filled = lines.filter((line) => line.namaBarang.trim() || line.jumlah.trim() || line.skus?.trim());
    if (!filled.length) {
      setLoading(false);
      setError("Pilih minimal satu nama barang dari Rekap SKUS.");
      return;
    }
    if (filled.some((line) => !line.skus?.trim() || !line.namaBarang.trim())) {
      setLoading(false);
      setError("Setiap baris barang harus dipilih dari dropdown Rekap SKUS.");
      return;
    }
    const res = await fetch("/api/outbound-sj", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gudang, tanggal, noSj, noPo, noKend, kepada, alamat, lines: filled }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Gagal menyimpan.");
      return;
    }
    const id = data.document?.docId;
    if (id) router.push(`/outbound-sj/${id}`);
    else router.refresh();
  }

  const inputClass =
    "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <Field label="Gudang">
          <select className={inputClass} value={gudang} onChange={(e) => setGudang(e.target.value)} required>
            {SUPPLIER_GUDANG_WAREHOUSE_OPTIONS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tanggal">
          <input type="date" className={inputClass} value={tanggal} onChange={(e) => setTanggal(e.target.value)} required />
        </Field>
        <Field label="No. Surat Keluar">
          <input className={inputClass} value={noSj} onChange={(e) => setNoSj(e.target.value)} required />
        </Field>
        <Field label="No. PO">
          <input className={inputClass} value={noPo} onChange={(e) => setNoPo(e.target.value)} />
        </Field>
        <Field label="No. Kendaraan">
          <input className={inputClass} value={noKend} onChange={(e) => setNoKend(e.target.value)} />
        </Field>
        <Field label="Kepada Yth">
          <input className={inputClass} value={kepada} onChange={(e) => setKepada(e.target.value)} required />
        </Field>
        <Field label="Alamat" className="sm:col-span-2">
          <textarea className={inputClass} rows={2} value={alamat} onChange={(e) => setAlamat(e.target.value)} />
        </Field>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-800">Baris barang</h2>
          <button
            type="button"
            className="text-sm text-blue-600 hover:underline"
            onClick={() => setLines((l) => [...l, emptyLine()])}
          >
            + Tambah baris
          </button>
        </div>
        <p className="text-xs text-slate-500">
          Nama barang dipilih dari katalog{" "}
          <a href="/skus" className="text-blue-600 hover:underline">
            Rekap SKUS
          </a>
          . Isi banyaknya dan isi per kemasan; jumlah dihitung otomatis.
        </p>
        {catalogError && <p className="text-sm text-red-600">{catalogError}</p>}
        {lines.map((line, index) => (
          <div
            key={index}
            className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-4"
          >
            <MiniField
              label="Banyaknya"
              value={line.banyaknya}
              placeholder="Contoh: 120 DUS"
              onChange={(v) => patchLine(index, "banyaknya", v)}
            />
            <MiniField
              label="Isi"
              value={line.isi}
              placeholder="Contoh: 30 PCS"
              onChange={(v) => patchLine(index, "isi", v)}
            />
            <MiniField
              label="Jumlah"
              value={line.jumlah}
              placeholder="banyaknya × isi"
              readOnly
              onChange={() => undefined}
            />
            <MiniField label="Keterangan" value={line.keterangan} onChange={(v) => patchLine(index, "keterangan", v)} />
            <div className="sm:col-span-4">
              <SkusNamaBarangSelect
                catalog={catalog}
                loading={catalogLoading}
                selectedSkus={line.skus ?? ""}
                selectedNama={line.namaBarang}
                onSelect={(row) =>
                  patchLineFields(index, {
                    skus: row?.skus ?? "",
                    namaBarang: row?.namaInternal ?? "",
                    skuLengkap: "",
                  })
                }
              />
            </div>
          </div>
        ))}
      </section>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={loading || catalogLoading}
        className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? "Menyimpan…" : "Simpan draft SKUS"}
      </button>
    </form>
  );

  function patchLine(index: number, key: keyof OutboundSjLine, value: string) {
    setLines((prev) => {
      const next = [...prev];
      const current = { ...next[index], [key]: value };
      if (key === "banyaknya" || key === "isi") {
        current.jumlah = calculateOutboundSjJumlah(current.banyaknya, current.isi);
      }
      next[index] = current;
      return next;
    });
  }

  function patchLineFields(index: number, patch: Partial<OutboundSjLine>) {
    setLines((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      return next;
    });
  }
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block text-sm text-slate-700 ${className}`}>
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}

function MiniField({
  label,
  value,
  onChange,
  className = "",
  placeholder,
  readOnly = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
  placeholder?: string;
  readOnly?: boolean;
}) {
  return (
    <label className={`block text-xs text-slate-600 ${className}`}>
      {label}
      <input
        className={`mt-0.5 w-full rounded border border-slate-300 px-2 py-1.5 text-sm ${
          readOnly ? "bg-slate-50 text-slate-700" : ""
        }`}
        value={value}
        placeholder={placeholder}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function SkusNamaBarangSelect({
  catalog,
  loading,
  selectedSkus,
  selectedNama,
  onSelect,
}: {
  catalog: SkuMasterRekapSkusRow[];
  loading: boolean;
  selectedSkus: string;
  selectedNama: string;
  onSelect: (row: SkuMasterRekapSkusRow | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((row) =>
      [row.skus, row.namaInternal, row.sourceTab].join(" ").toLowerCase().includes(q)
    );
  }, [catalog, query]);

  const label = selectedNama
    ? selectedSkus
      ? `${selectedNama} · ${selectedSkus}`
      : selectedNama
    : loading
      ? "Memuat katalog SKUS…"
      : "Pilih nama barang dari Rekap SKUS";

  return (
    <div className="relative block text-xs text-slate-600">
      <span>Nama barang</span>
      <button
        type="button"
        disabled={loading || catalog.length === 0}
        onClick={() => setOpen((v) => !v)}
        className="mt-0.5 flex w-full items-center justify-between rounded border border-slate-300 bg-white px-2 py-1.5 text-left text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-400"
      >
        <span className={selectedNama ? "" : "text-slate-400"}>{label}</span>
        <span className="ml-2 text-slate-400">▾</span>
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-full min-w-[16rem] rounded-lg border border-slate-200 bg-white shadow-lg">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari SKUS atau nama internal…"
            className="w-full border-b border-slate-100 px-2 py-1.5 text-sm outline-none"
          />
          <ul className="max-h-56 overflow-auto text-sm">
            <li>
              <button
                type="button"
                className="w-full px-2 py-1.5 text-left text-slate-500 hover:bg-slate-50"
                onClick={() => {
                  onSelect(null);
                  setOpen(false);
                  setQuery("");
                }}
              >
                Kosongkan pilihan
              </button>
            </li>
            {filtered.slice(0, 80).map((row) => (
              <li key={`${row.skus}-${row.rowNo}`}>
                <button
                  type="button"
                  className={`w-full px-2 py-1.5 text-left hover:bg-blue-50 ${
                    row.skus === selectedSkus ? "bg-blue-50" : ""
                  }`}
                  onClick={() => {
                    onSelect(row);
                    setOpen(false);
                    setQuery("");
                  }}
                >
                  <span className="block font-medium text-slate-900">{row.namaInternal || row.skus}</span>
                  <span className="block text-xs text-slate-500">
                    {row.skus}
                    {row.sourceTab ? ` · ${row.sourceTab}` : ""}
                  </span>
                </button>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="px-2 py-2 text-xs text-slate-500">Tidak ada barang yang cocok.</li>
            )}
            {filtered.length > 80 && (
              <li className="px-2 py-1.5 text-xs text-slate-500">
                Menampilkan 80 dari {filtered.length} hasil. Ketik lebih spesifik.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
