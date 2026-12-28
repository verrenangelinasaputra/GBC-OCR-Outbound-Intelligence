import "server-only";

import { listSkuMasterRekapSkulRows } from "@/lib/services/sku-master-sheet";
import type { OutboundSjLine } from "@/lib/outbound-sj/types";

export type OutboundSkulVariant = {
  skus: string;
  skuLengkap: string;
  namaInternalAccurate: string;
};

export async function listOutboundSkulVariants(skusCodes: string[]): Promise<OutboundSkulVariant[]> {
  const wanted = new Set(skusCodes.map((s) => s.trim().toLowerCase()).filter(Boolean));
  if (!wanted.size) return [];
  const rows = await listSkuMasterRekapSkulRows();
  return rows
    .filter((row) => wanted.has(row.skus.trim().toLowerCase()) && row.skuLengkap.trim())
    .map((row) => ({
      skus: row.skus.trim(),
      skuLengkap: row.skuLengkap.trim(),
      namaInternalAccurate: row.namaInternalAccurate.trim() || row.skuLengkap.trim(),
    }));
}

export function lineNeedsSkulName(line: OutboundSjLine): boolean {
  return !line.unavailable && !String(line.skuLengkap ?? "").trim();
}

export async function previewCompleteSkulNames(
  lines: OutboundSjLine[],
  preview: { skuLengkap?: string; namaBarang?: string }[]
): Promise<OutboundSjLine[]> {
  const variants = await listOutboundSkulVariants(lines.map((line) => line.skus ?? ""));
  const bySku = new Map(variants.map((v) => [v.skuLengkap.toLowerCase(), v]));
  return lines.map((line, index) => {
    const skuLengkap = String(preview[index]?.skuLengkap ?? "").trim();
    if (!skuLengkap || line.unavailable) return { ...line };
    const variant = bySku.get(skuLengkap.toLowerCase());
    if (!variant) return { ...line };
    if (line.skus?.trim() && variant.skus.toLowerCase() !== line.skus.trim().toLowerCase()) {
      return { ...line };
    }
    return {
      ...line,
      skuLengkap: variant.skuLengkap,
      namaBarang: variant.namaInternalAccurate,
      skus: variant.skus,
    };
  });
}

export async function applyCompleteSkulNames(
  lines: OutboundSjLine[],
  patches: { lineIndex: number; skuLengkap?: string; namaBarang?: string }[]
): Promise<OutboundSjLine[]> {
  const variants = await listOutboundSkulVariants(lines.map((line) => line.skus ?? ""));
  const bySku = new Map(variants.map((v) => [v.skuLengkap.toLowerCase(), v]));
  const next = lines.map((line) => ({ ...line }));

  for (const patch of patches) {
    const line = next[patch.lineIndex];
    if (!line || line.unavailable) continue;
    const skuLengkap = String(patch.skuLengkap ?? "").trim();
    if (!skuLengkap) continue;
    const variant = bySku.get(skuLengkap.toLowerCase());
    if (!variant) {
      throw new Error(`SKU lengkap "${skuLengkap}" tidak ada di REKAP SKUL.`);
    }
    if (line.skus?.trim() && variant.skus.toLowerCase() !== line.skus.trim().toLowerCase()) {
      throw new Error(`SKU lengkap "${skuLengkap}" tidak cocok dengan SKUS ${line.skus}.`);
    }
    line.skuLengkap = variant.skuLengkap;
    line.namaBarang = variant.namaInternalAccurate;
    line.skus = variant.skus;
  }

  const variantsBySkus = new Map<string, OutboundSkulVariant[]>();
  for (const variant of variants) {
    const key = variant.skus.toLowerCase();
    const list = variantsBySkus.get(key) ?? [];
    list.push(variant);
    variantsBySkus.set(key, list);
  }

  for (const [index, line] of next.entries()) {
    if (line.unavailable) continue;
    if (String(line.skuLengkap ?? "").trim()) continue;
    const options = variantsBySkus.get(String(line.skus ?? "").trim().toLowerCase()) ?? [];
    if (options.length === 1) {
      const only = options[0]!;
      line.skuLengkap = only.skuLengkap;
      line.namaBarang = only.namaInternalAccurate;
      line.skus = only.skus;
      continue;
    }
    throw new Error(`Pilih nama barang lengkap SKUL untuk baris ${index + 1}.`);
  }
  return next;
}
