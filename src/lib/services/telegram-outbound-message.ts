import { SUPPLIER_CUSTOMER_DESTINATION } from "@/lib/config/supplier-gudang";
import type { OutboundSjDocument, OutboundSjLine } from "@/lib/outbound-sj/types";

export type OutboundTelegramStage =
  | "pengecekkan"
  | "pengecekkan_ulang"
  | "revisi"
  | "finalisasi"
  | "finalisasi_update";

const TELEGRAM_TEXT_MAX = 4000;
const TELEGRAM_CAPTION_MAX = 1024;

export function outboundTelegramStageTitle(stage: OutboundTelegramStage): string {
  if (stage === "finalisasi") return "Finalisasi SKUS — Surat Keluar";
  if (stage === "finalisasi_update") return "Finalisasi SKUS diperbarui";
  if (stage === "revisi") return "Pengecekkan SKUS — revisi";
  if (stage === "pengecekkan_ulang") return "Pengecekkan SKUS — kirim ulang";
  return "Pengecekkan SKUS";
}

export function formatOutboundTelegramBarangLines(
  lines: OutboundSjLine[],
  options?: { useSkulName?: boolean; maxItems?: number }
): string[] {
  const maxItems = options?.maxItems ?? 30;
  const items = lines.filter((line) => String(line.namaBarang ?? "").trim() || String(line.skuLengkap ?? "").trim());
  if (!items.length) return [];

  const shown = items.slice(0, maxItems);
  const formatted = shown.map((line, idx) => formatOutboundBarangLine(idx + 1, line, Boolean(options?.useSkulName)));
  if (items.length > maxItems) {
    formatted.push(`… +${items.length - maxItems} baris lainnya (lihat Drive)`);
  }
  return formatted;
}

function formatOutboundBarangLine(index: number, line: OutboundSjLine, useSkulName: boolean): string {
  const skulName = String(line.skuLengkap ?? "").trim();
  const skusName = String(line.namaBarang ?? "").trim();
  const name = (useSkulName && skulName ? skulName : skusName || skulName || "—").toUpperCase();
  const jumlah = String(line.jumlah ?? "").trim();
  let text = `${index}. ${name}`;
  if (jumlah) text += ` — ${jumlah}`;
  if (line.unavailable) text += " [TIDAK TERSEDIA]";
  const ket = String(line.keterangan ?? "").trim();
  if (ket) {
    const short = ket.length > 60 ? `${ket.slice(0, 57)}…` : ket;
    text += ` (${short})`;
  }
  return text;
}

export function buildOutboundTelegramMessageText(params: {
  doc: OutboundSjDocument;
  stage: OutboundTelegramStage;
  driveUrl?: string;
  revisionSequence?: number;
}): string {
  const { doc, stage, driveUrl, revisionSequence } = params;
  const isCustomer = doc.gudang.trim() === SUPPLIER_CUSTOMER_DESTINATION;
  const useSkulName = stage === "finalisasi" || stage === "finalisasi_update";
  const title = outboundTelegramStageTitle(stage);

  const lines = [
    title,
    "",
    isCustomer ? `Tujuan: ${SUPPLIER_CUSTOMER_DESTINATION}` : `Gudang: ${doc.gudang || "—"}`,
    `Tanggal: ${doc.tanggal || "—"}`,
    `No. Surat Keluar: ${doc.noSj || "—"}`,
    `No. PO: ${doc.noPo?.trim() || "—"}`,
    `Kepada: ${doc.kepada || "—"}`,
    `Alamat: ${doc.alamat?.trim() || "—"}`,
    `No. Kendaraan: ${doc.noKend?.trim() || "—"}`,
    `Ref: ${doc.docId}`,
  ];

  if (revisionSequence) {
    lines.push(`Revisi ke: ${revisionSequence}`);
  }

  const barangLines = formatOutboundTelegramBarangLines(doc.lines, { useSkulName });
  lines.push("");
  if (barangLines.length) {
    lines.push("Barang:");
    lines.push(...barangLines);
  } else {
    lines.push("Barang: —");
  }

  if (driveUrl?.trim()) {
    lines.push("", `Drive: ${driveUrl.trim()}`);
  }

  return clipTelegramText(lines.join("\n"), TELEGRAM_TEXT_MAX);
}

export function buildOutboundTelegramPhotoCaption(params: {
  doc: OutboundSjDocument;
  stage: OutboundTelegramStage;
}): string {
  const title = outboundTelegramStageTitle(params.stage);
  const dest =
    params.doc.gudang.trim() === SUPPLIER_CUSTOMER_DESTINATION
      ? `Customer — ${params.doc.kepada || "—"}`
      : params.doc.gudang || "—";
  return clipTelegramText(
    `${title}\n${dest}\nNo. Surat Keluar: ${params.doc.noSj || "—"}\nTanggal: ${params.doc.tanggal || "—"}`,
    TELEGRAM_CAPTION_MAX
  );
}

function clipTelegramText(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 16)}\n…(dipotong)`;
}
