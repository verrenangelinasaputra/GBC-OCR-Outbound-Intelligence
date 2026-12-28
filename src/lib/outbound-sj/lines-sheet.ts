import type { OutboundSjDocument, OutboundSjLine, OutboundSjStatus } from "@/lib/outbound-sj/types";

export const OUTBOUND_SJ_SHEET_HEADERS = [
  "doc_id",
  "status",
  "created_at",
  "created_by",
  "verified_at",
  "verified_by",
  "gudang",
  "tanggal",
  "no_sj",
  "no_po",
  "no_kend",
  "kepada",
  "alamat",
  "banyaknya",
  "isi",
  "nama_barang",
  "jumlah",
  "keterangan",
  "skus",
  "nama_skul",
  "tidak_tersedia",
  "skus_drive_url",
  "skul_drive_url",
  "revision_drive_url",
  "revision_count",
] as const;

export const OUTBOUND_SJ_LAST_COLUMN = "Y";

const EMPTY_LINE: OutboundSjLine = {
  banyaknya: "",
  isi: "",
  namaBarang: "",
  jumlah: "",
  keterangan: "",
};

function cell(row: string[], index: number): string {
  return String(row[index] ?? "").trim();
}

function unavailableLabel(value: boolean | undefined): string {
  return value ? "Ya" : "Tidak";
}

function parseUnavailable(value: string): boolean {
  const text = value.trim().toLowerCase();
  return text === "ya" || text === "y" || text === "true" || text === "1";
}

function lineFromJson(raw: unknown): OutboundSjLine | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  return {
    banyaknya: String(row.banyaknya ?? ""),
    isi: String(row.isi ?? ""),
    namaBarang: String(row.namaBarang ?? ""),
    jumlah: String(row.jumlah ?? ""),
    keterangan: String(row.keterangan ?? ""),
    skuLengkap: String(row.skuLengkap ?? "") || undefined,
    skus: String(row.skus ?? "") || undefined,
    unavailable: Boolean(row.unavailable),
  };
}

function parseJsonLines(raw: string): OutboundSjLine[] | null {
  const text = raw.trim();
  if (!text.startsWith("[") && !text.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(text) as unknown;
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return rows.map(lineFromJson).filter((line): line is OutboundSjLine => Boolean(line));
  } catch {
    return null;
  }
}

function parsePackedTextLine(raw: string): OutboundSjLine | null {
  const text = raw.trim();
  if (!text) return null;
  const parts = text.split("|").map((part) => part.trim());
  if (parts.length === 1) {
    return { ...EMPTY_LINE, namaBarang: parts[0] ?? "" };
  }
  return {
    banyaknya: parts[0] ?? "",
    isi: parts[1] ?? "",
    namaBarang: parts[2] ?? "",
    jumlah: parts[3] ?? "",
    keterangan: parts[4] ?? "",
    skus: parts[5] || undefined,
    skuLengkap: parts[6] || undefined,
    unavailable: parseUnavailable(parts[7] ?? ""),
  };
}

export function parsePackedOutboundSjLinesCell(raw: string | undefined | null): OutboundSjLine[] {
  const text = String(raw ?? "").trim();
  if (!text) return [];
  const jsonLines = parseJsonLines(text);
  if (jsonLines) return jsonLines;
  return text
    .split(/\r?\n/)
    .map(parsePackedTextLine)
    .filter((line): line is OutboundSjLine => Boolean(line));
}

export function isOutboundSjColumnLayout(headerRow: string[] | undefined): boolean {
  const headers = (headerRow ?? []).map((value) => String(value ?? "").trim().toLowerCase());
  return headers[13] === "banyaknya" && headers[15] === "nama_barang" && headers[20] === "tidak_tersedia";
}

export function lineFromOutboundSjColumns(row: string[]): OutboundSjLine {
  return {
    banyaknya: cell(row, 13),
    isi: cell(row, 14),
    namaBarang: cell(row, 15),
    jumlah: cell(row, 16),
    keterangan: cell(row, 17),
    skus: cell(row, 18) || undefined,
    skuLengkap: cell(row, 19) || undefined,
    unavailable: parseUnavailable(cell(row, 20)),
  };
}

function documentFromHeader(rowNumber: number, row: string[], driveOffset: number): OutboundSjDocument | null {
  const docId = cell(row, 0);
  if (!docId) return null;
  return {
    rowNumber,
    docId,
    status: (cell(row, 1) as OutboundSjStatus) || "SKUS_DRAFT",
    createdAt: String(row[2] ?? ""),
    createdBy: String(row[3] ?? ""),
    verifiedAt: String(row[4] ?? ""),
    verifiedBy: String(row[5] ?? ""),
    gudang: String(row[6] ?? ""),
    tanggal: String(row[7] ?? ""),
    noSj: String(row[8] ?? ""),
    noPo: String(row[9] ?? ""),
    noKend: String(row[10] ?? ""),
    kepada: String(row[11] ?? ""),
    alamat: String(row[12] ?? ""),
    lines: [],
    skusDriveUrl: cell(row, driveOffset),
    skulDriveUrl: cell(row, driveOffset + 1),
    revisionDriveUrl: cell(row, driveOffset + 2),
    revisionCount: Number.parseInt(cell(row, driveOffset + 3) || "0", 10) || 0,
  };
}

export function parseLegacyOutboundSjRow(rowNumber: number, row: string[]): OutboundSjDocument | null {
  const doc = documentFromHeader(rowNumber, row, 14);
  if (!doc) return null;
  doc.lines = parsePackedOutboundSjLinesCell(row[13]);
  return doc;
}

export function parseOutboundSjSheetRows(rows: string[][]): OutboundSjDocument[] {
  const docs: OutboundSjDocument[] = [];
  const byId = new Map<string, OutboundSjDocument>();
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i] ?? [];
    const docId = cell(row, 0);
    if (!docId) continue;
    const line = lineFromOutboundSjColumns(row);
    const existing = byId.get(docId);
    if (existing) {
      existing.lines.push(line);
      continue;
    }
    const doc = documentFromHeader(i + 2, row, 21);
    if (!doc) continue;
    doc.lines = [line];
    byId.set(docId, doc);
    docs.push(doc);
  }
  return docs;
}

function lineValues(line: OutboundSjLine): string[] {
  return [
    line.banyaknya ?? "",
    line.isi ?? "",
    line.namaBarang ?? "",
    line.jumlah ?? "",
    line.keterangan ?? "",
    line.skus ?? "",
    line.skuLengkap ?? "",
    unavailableLabel(line.unavailable),
  ];
}

export function outboundSjDocumentToSheetRows(doc: OutboundSjDocument): string[][] {
  const lines = doc.lines.length ? doc.lines : [EMPTY_LINE];
  return lines.map((line) => [
    doc.docId,
    doc.status,
    doc.createdAt,
    doc.createdBy,
    doc.verifiedAt,
    doc.verifiedBy,
    doc.gudang,
    doc.tanggal,
    doc.noSj,
    doc.noPo,
    doc.noKend,
    doc.kepada,
    doc.alamat,
    ...lineValues(line),
    doc.skusDriveUrl ?? "",
    doc.skulDriveUrl ?? "",
    doc.revisionDriveUrl ?? "",
    String(doc.revisionCount ?? 0),
  ]);
}

export function outboundSjDocumentsToSheetRows(docs: OutboundSjDocument[]): string[][] {
  return docs.flatMap((doc) => outboundSjDocumentToSheetRows(doc));
}
