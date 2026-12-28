import "server-only";

import { listSkuMasterRekapSkusRows } from "@/lib/services/sku-master-sheet";
import type { SkuMasterRekapSkusRow } from "@/lib/sku-master/types";

function rowMatches(row: SkuMasterRekapSkusRow, query: string): boolean {
  const blob = [row.skus, row.namaInternal, row.sourceTab, row.rowNo].join(" ").toLowerCase();
  return blob.includes(query);
}

/** Katalog yang sama dengan halaman /skus (tab REKAP SKUS). */
export async function listRekapSkusProducts(query = ""): Promise<SkuMasterRekapSkusRow[]> {
  const rows = await listSkuMasterRekapSkusRows();
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((row) => rowMatches(row, q));
}
