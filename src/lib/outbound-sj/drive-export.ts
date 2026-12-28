import "server-only";

import { getOutboundSuratKeluarDriveRootId } from "@/lib/config/outbound-surat-keluar-drive";
import { getOutboundSjSpreadsheetId, getOutboundSjTabName } from "@/lib/config/outbound-sj-sheet";
import { SUPPLIER_CUSTOMER_DESTINATION, SUPPLIER_GUDANG_WAREHOUSE_OPTIONS } from "@/lib/config/supplier-gudang";
import type { GoogleExportConfig } from "@/lib/providers/google-workspace/config";
import { loadServiceAccountCredentials } from "@/lib/providers/google-workspace/config";
import { findOrCreateDriveFolder, uploadFileToDrive } from "@/lib/providers/google-workspace/client";
import { renderOutboundSuratKeluarPng } from "@/lib/outbound-sj/render";
import {
  outboundDriveStageFolderName,
} from "@/lib/outbound-sj/drive-folders";
import type { OutboundSjDocument } from "@/lib/outbound-sj/types";

export {
  OUTBOUND_DRIVE_FINALISASI_FOLDER,
  OUTBOUND_DRIVE_PENGECEKKAN_FOLDER,
  outboundDriveStageFolderName,
} from "@/lib/outbound-sj/drive-folders";

function normalizeTanggalIso(tanggal: string): string {
  const t = tanggal.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const slash = t.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (slash) {
    const d = slash[1].padStart(2, "0");
    const m = slash[2].padStart(2, "0");
    return `${slash[3]}-${m}-${d}`;
  }
  return t.replace(/\//g, "-");
}

function sanitizeFileToken(value: string): string {
  return value.trim().replace(/[/\\?%*:|"<>]/g, "_") || "UNKNOWN";
}

/** Folder di dalam gudang: `2026-11-17 - 1234` */
export function buildOutboundSuratKeluarDriveSubfolderName(doc: OutboundSjDocument): string {
  const dateLabel = normalizeTanggalIso(doc.tanggal);
  const noSj = sanitizeFileToken(doc.noSj || "UNKNOWN");
  return `${dateLabel} - ${noSj}`;
}

export function outboundDocumentImageTitle(doc: OutboundSjDocument): string {
  return doc.status === "SKUL" ? "SURAT KELUAR" : "PENGECEKKAN SURAT KELUAR";
}

function outboundDriveNameParts(doc: OutboundSjDocument) {
  return {
    dateLabel: normalizeTanggalIso(doc.tanggal),
    noSj: sanitizeFileToken(doc.noSj || "UNKNOWN"),
    gudang: sanitizeFileToken(doc.gudang || "Gudang"),
  };
}

/** File SKUS di Drive: `PENGECEKKAN SURAT KELUAR_2026-11-17_1234_Gudang Karanggan.png` */
export function buildOutboundSuratKeluarDriveFileName(doc: OutboundSjDocument): string {
  const { dateLabel, noSj, gudang } = outboundDriveNameParts(doc);
  return `${outboundDocumentImageTitle(doc)}_${dateLabel}_${noSj}_${gudang}.png`;
}

/** Nama unduh/preview saat masih draft. */
export const OUTBOUND_SURAT_KELUAR_DRAFT_IMAGE_NAME = "PENGECEKKAN SURAT KELUAR.png";

function getOutboundDriveExportConfig(): GoogleExportConfig {
  const creds = loadServiceAccountCredentials();
  if (!creds) {
    throw new Error(
      "Service account Google belum diatur (GOOGLE_SERVICE_ACCOUNT_JSON). Diperlukan untuk simpan gambar ke Drive."
    );
  }
  return {
    enabled: true,
    driveFolderId: getOutboundSuratKeluarDriveRootId(),
    sheetId: getOutboundSjSpreadsheetId(),
    sheetTab: getOutboundSjTabName(),
    credentials: creds,
  };
}

function assertWarehouseGudang(gudang: string): void {
  const g = gudang.trim();
  if (!g || g === SUPPLIER_CUSTOMER_DESTINATION) {
    throw new Error("Pilih gudang tujuan yang valid (bukan Customer) sebelum kirim ke verifikasi.");
  }
  if (!SUPPLIER_GUDANG_WAREHOUSE_OPTIONS.includes(g as (typeof SUPPLIER_GUDANG_WAREHOUSE_OPTIONS)[number])) {
    throw new Error(`Gudang "${g}" tidak dikenali. Sesuaikan dengan folder Drive di dalam folder root outbound.`);
  }
}

async function uploadOutboundPngToGudangDrive(
  doc: OutboundSjDocument,
  buffer: Buffer,
  fileName: string,
  stage: "pengecekkan" | "finalisasi"
): Promise<{ fileId: string; fileUrl: string; fileName: string }> {
  assertWarehouseGudang(doc.gudang);
  const config = getOutboundDriveExportConfig();
  const rootId = getOutboundSuratKeluarDriveRootId();
  const gudangFolderId = await findOrCreateDriveFolder({
    config,
    parentId: rootId,
    folderName: doc.gudang.trim(),
  });
  const dateFolderId = await findOrCreateDriveFolder({
    config,
    parentId: gudangFolderId,
    folderName: buildOutboundSuratKeluarDriveSubfolderName(doc),
  });
  const stageFolderId = await findOrCreateDriveFolder({
    config,
    parentId: dateFolderId,
    folderName: outboundDriveStageFolderName(stage),
  });
  const uploaded = await uploadFileToDrive({
    config,
    buffer,
    fileName,
    mimeType: "image/png",
    folderId: stageFolderId,
  });
  return { ...uploaded, fileName };
}

export async function uploadOutboundSkusSuratKeluarToDrive(
  doc: OutboundSjDocument
): Promise<{ fileId: string; fileUrl: string; fileName: string }> {
  const buffer = await renderOutboundSuratKeluarPng(doc);
  const fileName = buildOutboundSuratKeluarDriveFileName(doc);
  return uploadOutboundPngToGudangDrive(doc, buffer, fileName, "pengecekkan");
}

export function buildOutboundSkulDriveFileName(doc: OutboundSjDocument): string {
  const { dateLabel, noSj, gudang } = outboundDriveNameParts(doc);
  return `SURAT KELUAR_${dateLabel}_${noSj}_${gudang}.png`;
}

export function buildOutboundRevisionDriveFileName(doc: OutboundSjDocument, sequence: number): string {
  const { dateLabel, noSj, gudang } = outboundDriveNameParts(doc);
  const n = Math.max(1, sequence);
  return `PENGECEKKAN SURAT KELUAR_REV${n}_${dateLabel}_${noSj}_${gudang}.png`;
}

export async function uploadOutboundSkulSuratKeluarToDrive(
  doc: OutboundSjDocument
): Promise<{ fileId: string; fileUrl: string; fileName: string }> {
  const skulDoc = { ...doc, status: "SKUL" as const };
  const buffer = await renderOutboundSuratKeluarPng(skulDoc);
  const fileName = buildOutboundSkulDriveFileName(doc);
  return uploadOutboundPngToGudangDrive(doc, buffer, fileName, "finalisasi");
}

export async function uploadOutboundRevisionSuratKeluarToDrive(
  doc: OutboundSjDocument,
  sequence: number
): Promise<{ fileId: string; fileUrl: string; fileName: string }> {
  const buffer = await renderOutboundSuratKeluarPng(doc, { revisionSequence: sequence });
  const fileName = buildOutboundRevisionDriveFileName(doc, sequence);
  return uploadOutboundPngToGudangDrive(doc, buffer, fileName, "pengecekkan");
}