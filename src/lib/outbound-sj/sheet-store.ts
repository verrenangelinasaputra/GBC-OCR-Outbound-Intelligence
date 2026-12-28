import "server-only";

import { randomUUID } from "node:crypto";
import { google } from "googleapis";
import { getOutboundSjSpreadsheetId, getOutboundSjTabName } from "@/lib/config/outbound-sj-sheet";
import { isOutboundDestination } from "@/lib/config/supplier-gudang";
import { isTabSetupCached, markTabSetupCached, tabSetupCacheKey } from "@/lib/google-sheets/tab-setup-cache";
import { mapSheetApiError, SHEET_QUOTA_USER_MESSAGE } from "@/lib/google-sheets/sheet-values";
import { createGoogleSheetsAuthClient } from "@/lib/providers/google-workspace/client";
import { getGoogleExportConfigOptional } from "@/lib/providers/google-workspace/config";
import { googleConfigForSpreadsheet } from "@/lib/services/sku-rekap-catalog";
import {
  isOutboundSjColumnLayout,
  OUTBOUND_SJ_LAST_COLUMN,
  OUTBOUND_SJ_SHEET_HEADERS,
  outboundSjDocumentToSheetRows,
  outboundSjDocumentsToSheetRows,
  parseLegacyOutboundSjRow,
  parseOutboundSjSheetRows,
} from "@/lib/outbound-sj/lines-sheet";
import { replaceSheetRows } from "@/lib/google-sheets/sheet-values";
import type {
  OutboundSjCreateInput,
  OutboundSjDocument,
  OutboundSjHeader,
  OutboundSjLinePatch,
  OutboundSjStatus,
} from "@/lib/outbound-sj/types";

const HEADERS = OUTBOUND_SJ_SHEET_HEADERS;
const COL_RANGE = `A:${OUTBOUND_SJ_LAST_COLUMN}`;
const LIST_CACHE_MS = 20_000;

let listCache: { at: number; docs: OutboundSjDocument[] } | null = null;
let listInflight: Promise<OutboundSjDocument[]> | null = null;

function cloneDoc(doc: OutboundSjDocument): OutboundSjDocument {
  return { ...doc, lines: doc.lines.map((line) => ({ ...line })) };
}

function cloneDocs(docs: OutboundSjDocument[]): OutboundSjDocument[] {
  return docs.map(cloneDoc);
}

export function invalidateOutboundSjCache(): void {
  listCache = null;
}

function quoteTab(tab: string): string {
  return `'${tab.replace(/'/g, "''")}'`;
}

async function sheetsClient() {
  const base = getGoogleExportConfigOptional();
  const sheetId = getOutboundSjSpreadsheetId();
  const cfg = googleConfigForSpreadsheet(sheetId) ?? base;
  if (!cfg) {
    throw new Error("Google export belum dikonfigurasi (service account + sheet).");
  }
  return {
    sheets: google.sheets({ version: "v4", auth: createGoogleSheetsAuthClient(cfg) }),
    sheetId,
    tab: getOutboundSjTabName(),
  };
}

async function ensureTab(sheets: ReturnType<typeof google.sheets>, sheetId: string, tab: string) {
  const cacheKey = tabSetupCacheKey(sheetId, tab, "outbound-sj-columns");
  if (isTabSetupCached(cacheKey)) return;
  const meta = await sheets.spreadsheets.get({ spreadsheetId: sheetId, fields: "sheets.properties.title" });
  if (!meta.data.sheets?.some((s) => s.properties?.title === tab)) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: sheetId,
      requestBody: { requests: [{ addSheet: { properties: { title: tab } } }] },
    });
  }
  const head = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `${quoteTab(tab)}!A1:${OUTBOUND_SJ_LAST_COLUMN}1`,
  });
  const headerRow = head.data.values?.[0] ?? [];
  const first = String(headerRow[0] ?? "").trim().toLowerCase();
  if (first !== "doc_id") {
    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: `${quoteTab(tab)}!A1:${OUTBOUND_SJ_LAST_COLUMN}1`,
      valueInputOption: "RAW",
      requestBody: { values: [Array.from(HEADERS)] },
    });
  }
  markTabSetupCached(cacheKey);
}

function sheetRowsHaveData(rows: string[][]): boolean {
  return rows.some((row) => row.some((cell) => String(cell ?? "").trim()));
}

async function writeOutboundSjSheet(
  sheets: ReturnType<typeof google.sheets>,
  sheetId: string,
  tab: string,
  docs: OutboundSjDocument[],
  priorRowCount?: number
): Promise<void> {
  if (!docs.length && (priorRowCount ?? 0) > 1) {
    throw new Error("Penulisan sheet dibatalkan agar data surat keluar yang ada tidak terhapus.");
  }
  const rows = [Array.from(HEADERS), ...outboundSjDocumentsToSheetRows(docs)];
  await replaceSheetRows(sheets, sheetId, tab, rows, OUTBOUND_SJ_LAST_COLUMN, priorRowCount);
}

async function fetchOutboundSjDocuments(): Promise<OutboundSjDocument[]> {
  const { sheets, sheetId, tab } = await sheetsClient();
  await ensureTab(sheets, sheetId, tab);
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `${quoteTab(tab)}!A1:${OUTBOUND_SJ_LAST_COLUMN}`,
  });
  const values = res.data.values ?? [];
  const headerRow = values[0] ?? [];
  const dataRows = values.slice(1);
  let docs: OutboundSjDocument[] = [];
  if (isOutboundSjColumnLayout(headerRow)) {
    docs = parseOutboundSjSheetRows(dataRows);
  } else {
    for (let i = 0; i < dataRows.length; i += 1) {
      const parsed = parseLegacyOutboundSjRow(i + 2, dataRows[i] ?? []);
      if (parsed) docs.push(parsed);
    }
    if (!docs.length && sheetRowsHaveData(dataRows)) {
      throw new Error("Gagal membaca data surat keluar. Sheet tidak diubah.");
    }
    await writeOutboundSjSheet(sheets, sheetId, tab, docs, values.length);
  }
  return docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function loadOutboundSjDocuments(): Promise<OutboundSjDocument[]> {
  const now = Date.now();
  if (listCache && now - listCache.at < LIST_CACHE_MS) return cloneDocs(listCache.docs);
  if (listInflight) return cloneDocs(await listInflight);

  listInflight = (async () => {
    try {
      const docs = await fetchOutboundSjDocuments();
      listCache = { at: Date.now(), docs };
      return docs;
    } catch (e) {
      const mapped = mapSheetApiError(e);
      if (listCache && mapped.message === SHEET_QUOTA_USER_MESSAGE) {
        return listCache.docs;
      }
      throw mapped;
    } finally {
      listInflight = null;
    }
  })();

  return cloneDocs(await listInflight);
}

export async function listOutboundSjDocuments(filter?: {
  status?: OutboundSjStatus | OutboundSjStatus[];
}): Promise<OutboundSjDocument[]> {
  const docs = await loadOutboundSjDocuments();
  const statuses = filter?.status
    ? Array.isArray(filter.status)
      ? filter.status
      : [filter.status]
    : null;
  if (!statuses) return docs;
  return docs.filter((doc) => statuses.includes(doc.status));
}

export async function getOutboundSjDocument(docId: string): Promise<OutboundSjDocument | null> {
  const all = await listOutboundSjDocuments();
  return all.find((d) => d.docId === docId) ?? null;
}

export async function createOutboundSjDocument(
  input: OutboundSjCreateInput,
  createdBy: string
): Promise<OutboundSjDocument> {
  if (!isOutboundDestination(input.gudang)) {
    throw new Error("Pilih gudang atau Customer yang valid.");
  }
  const doc: OutboundSjDocument = {
    rowNumber: 0,
    docId: `OSJ-${randomUUID().slice(0, 8).toUpperCase()}`,
    status: "SKUS_DRAFT",
    createdAt: new Date().toISOString(),
    createdBy,
    verifiedAt: "",
    verifiedBy: "",
    ...input,
    skusDriveUrl: "",
    skulDriveUrl: "",
    revisionDriveUrl: "",
    revisionCount: 0,
    lines: input.lines.filter((l) => l.namaBarang.trim() || l.jumlah.trim()),
  };
  const { sheets, sheetId, tab } = await sheetsClient();
  await ensureTab(sheets, sheetId, tab);
  await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: `${quoteTab(tab)}!${COL_RANGE}`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: outboundSjDocumentToSheetRows(doc) },
  });
  invalidateOutboundSjCache();
  return (await getOutboundSjDocument(doc.docId)) ?? doc;
}

export async function updateOutboundSjRow(doc: OutboundSjDocument): Promise<void> {
  const { sheets, sheetId, tab } = await sheetsClient();
  await ensureTab(sheets, sheetId, tab);
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `${quoteTab(tab)}!A1:${OUTBOUND_SJ_LAST_COLUMN}`,
  });
  const values = res.data.values ?? [];
  const headerRow = values[0] ?? [];
  const dataRows = values.slice(1);
  const current = isOutboundSjColumnLayout(headerRow)
    ? parseOutboundSjSheetRows(dataRows)
    : dataRows
        .map((row, i) => parseLegacyOutboundSjRow(i + 2, row))
        .filter((item): item is OutboundSjDocument => Boolean(item));
  const index = current.findIndex((item) => item.docId === doc.docId);
  if (index < 0) throw new Error("Baris dokumen tidak ditemukan di sheet.");
  current[index] = { ...doc, rowNumber: current[index]!.rowNumber };
  await writeOutboundSjSheet(sheets, sheetId, tab, current, values.length);
  invalidateOutboundSjCache();
}

export async function submitOutboundSjForVerification(
  docId: string,
  options?: { skusDriveUrl?: string }
): Promise<OutboundSjDocument> {
  const doc = await getOutboundSjDocument(docId);
  if (!doc) throw new Error("Dokumen tidak ditemukan.");
  const allowed: OutboundSjStatus[] = ["SKUS_DRAFT", "SKUS_REVISION_REQUESTED"];
  if (!allowed.includes(doc.status)) {
    throw new Error("Hanya draft atau dokumen revisi yang bisa dikirim ulang ke verifikasi.");
  }
  const wasRevision = doc.status === "SKUS_REVISION_REQUESTED";
  doc.status = "SKUS_SUBMITTED";
  if (wasRevision) {
    doc.lines = doc.lines.map((l) => ({ ...l, unavailable: false }));
  }
  if (options?.skusDriveUrl?.trim()) {
    doc.skusDriveUrl = options.skusDriveUrl.trim();
  }
  await updateOutboundSjRow(doc);
  return doc;
}

export function applyOutboundSjHeader(
  doc: OutboundSjDocument,
  header?: Partial<OutboundSjHeader>
): OutboundSjDocument {
  if (!header) return doc;
  const next = { ...doc };
  if (header.gudang !== undefined) next.gudang = header.gudang.trim();
  if (header.tanggal !== undefined) next.tanggal = header.tanggal.trim();
  if (header.noSj !== undefined) next.noSj = header.noSj.trim();
  if (header.noPo !== undefined) next.noPo = header.noPo.trim();
  if (header.noKend !== undefined) next.noKend = header.noKend.trim();
  if (header.kepada !== undefined) next.kepada = header.kepada.trim();
  if (header.alamat !== undefined) next.alamat = header.alamat.trim();
  if (!next.gudang || !next.tanggal || !next.noSj || !next.kepada) {
    throw new Error("Gudang, tanggal, nomor surat keluar, dan penerima wajib diisi.");
  }
  if (!isOutboundDestination(next.gudang)) {
    throw new Error(`Tujuan "${next.gudang}" tidak dikenali.`);
  }
  return next;
}

export function outboundSjHeaderChanged(doc: OutboundSjDocument, header?: Partial<OutboundSjHeader>): boolean {
  if (!header) return false;
  const next = applyOutboundSjHeader(doc, header);
  return (
    next.gudang !== doc.gudang ||
    next.tanggal !== doc.tanggal ||
    next.noSj !== doc.noSj ||
    next.noPo !== doc.noPo ||
    next.noKend !== doc.noKend ||
    next.kepada !== doc.kepada ||
    next.alamat !== doc.alamat
  );
}

export function applyOutboundSjLinePatches(
  doc: OutboundSjDocument,
  patches: OutboundSjLinePatch[]
): OutboundSjDocument {
  const next = doc.lines.map((l) => ({ ...l }));
  for (const patch of patches) {
    const idx = patch.lineIndex;
    if (idx < 0 || idx >= next.length) continue;
    const line = next[idx]!;
    if (patch.unavailable !== undefined) line.unavailable = patch.unavailable;
    if (patch.keterangan !== undefined) line.keterangan = patch.keterangan;
    if (patch.banyaknya !== undefined) line.banyaknya = patch.banyaknya;
    if (patch.isi !== undefined) line.isi = patch.isi;
    if (patch.namaBarang !== undefined) line.namaBarang = patch.namaBarang;
    if (patch.jumlah !== undefined) line.jumlah = patch.jumlah;
    if (patch.skuLengkap !== undefined) line.skuLengkap = patch.skuLengkap;
    if (patch.skus !== undefined) line.skus = patch.skus;
    if (line.unavailable && !String(line.keterangan ?? "").trim()) {
      line.keterangan = "Tidak tersedia";
    }
    next[idx] = line;
  }
  return { ...doc, lines: next };
}

export async function updateOutboundSjDocumentContent(
  docId: string,
  input: { lines?: OutboundSjDocument["lines"] } & Partial<OutboundSjHeader>
): Promise<OutboundSjDocument> {
  const doc = await getOutboundSjDocument(docId);
  if (!doc) throw new Error("Dokumen tidak ditemukan.");
  const editable: OutboundSjStatus[] = ["SKUS_DRAFT", "SKUS_REVISION_REQUESTED"];
  if (!editable.includes(doc.status)) {
    throw new Error("Dokumen tidak bisa diedit pada status ini.");
  }
  const next = applyOutboundSjHeader(doc, input);
  if (input.lines) next.lines = input.lines;
  await updateOutboundSjRow(next);
  return next;
}

export async function approveOutboundSjAsSkul(
  docId: string,
  verifiedBy: string,
  options?: { skulDriveUrl?: string; lines?: OutboundSjDocument["lines"]; header?: Partial<OutboundSjHeader> }
): Promise<OutboundSjDocument> {
  const loaded = await getOutboundSjDocument(docId);
  if (!loaded) throw new Error("Dokumen tidak ditemukan.");
  if (loaded.status !== "SKUS_SUBMITTED") throw new Error("Hanya SKUS yang menunggu verifikasi yang bisa disetujui.");
  const doc = applyOutboundSjHeader(loaded, options?.header);
  if (options?.lines) doc.lines = options.lines;
  const hasUnavailable = doc.lines.some((l) => l.unavailable);
  if (hasUnavailable) {
    throw new Error("Ada barang ditandai tidak tersedia — gunakan Kirim revisi ke gudang, bukan setujui SKUL.");
  }
  doc.status = "SKUL";
  doc.verifiedAt = new Date().toISOString();
  doc.verifiedBy = verifiedBy;
  if (options?.skulDriveUrl?.trim()) doc.skulDriveUrl = options.skulDriveUrl.trim();
  await updateOutboundSjRow(doc);
  return doc;
}

export async function updateOutboundSjSkulLines(
  docId: string,
  lines: OutboundSjDocument["lines"],
  options?: { skulDriveUrl?: string }
): Promise<OutboundSjDocument> {
  const doc = await getOutboundSjDocument(docId);
  if (!doc) throw new Error("Dokumen tidak ditemukan.");
  if (doc.status !== "SKUL") throw new Error("Nama lengkap SKUL hanya bisa dilengkapi pada dokumen SKUL.");
  doc.lines = lines;
  if (options?.skulDriveUrl?.trim()) doc.skulDriveUrl = options.skulDriveUrl.trim();
  await updateOutboundSjRow(doc);
  return doc;
}

export async function requestOutboundSjRevision(
  docId: string,
  verifiedBy: string,
  patches: OutboundSjLinePatch[],
  options: { revisionDriveUrl: string; header?: Partial<OutboundSjHeader> }
): Promise<OutboundSjDocument> {
  const loaded = await getOutboundSjDocument(docId);
  if (!loaded) throw new Error("Dokumen tidak ditemukan.");
  if (loaded.status !== "SKUS_SUBMITTED") throw new Error("Hanya SKUS menunggu verifikasi yang bisa direvisi.");
  const headerChanged = outboundSjHeaderChanged(loaded, options.header);
  let updated = applyOutboundSjLinePatches(applyOutboundSjHeader(loaded, options.header), patches);
  const marked = updated.lines.filter((l) => l.unavailable);
  if (!marked.length && !headerChanged) {
    throw new Error("Ubah gudang, No. PO, alamat, atau data header lain, atau centang barang tidak tersedia.");
  }
  for (const line of marked) {
    if (!String(line.keterangan ?? "").trim()) {
      throw new Error("Isi keterangan untuk setiap barang yang tidak tersedia.");
    }
  }
  updated.status = "SKUS_REVISION_REQUESTED";
  updated.verifiedAt = new Date().toISOString();
  updated.verifiedBy = verifiedBy;
  updated.revisionCount = (updated.revisionCount || 0) + 1;
  updated.revisionDriveUrl = options.revisionDriveUrl.trim();
  await updateOutboundSjRow(updated);
  return updated;
}