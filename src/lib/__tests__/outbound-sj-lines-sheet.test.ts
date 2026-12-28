import { describe, expect, it } from "vitest";
import {
  isOutboundSjColumnLayout,
  outboundSjDocumentToSheetRows,
  parseLegacyOutboundSjRow,
  parseOutboundSjSheetRows,
  parsePackedOutboundSjLinesCell,
} from "@/lib/outbound-sj/lines-sheet";
import type { OutboundSjDocument, OutboundSjLine } from "@/lib/outbound-sj/types";

const sampleLines: OutboundSjLine[] = [
  {
    banyaknya: "120 DUS",
    isi: "30 PCS",
    namaBarang: "PET BR 20ml N18 Biru D TM",
    jumlah: "150 PCS",
    keterangan: "",
    skus: "PETBR20N18BRUDTM",
    skuLengkap: "PET BR 20ml N18 Biru D TM",
    unavailable: false,
  },
  {
    banyaknya: "10 DUS",
    isi: "",
    namaBarang: "PET BR 60ml N24 Hijau",
    jumlah: "20 PCS",
    keterangan: "Tidak tersedia",
    skus: "PETBR60N24HJU",
    unavailable: true,
  },
];

const sampleDoc: OutboundSjDocument = {
  rowNumber: 2,
  docId: "OSJ-TEST",
  status: "SKUS_DRAFT",
  createdAt: "2026-12-28T00:00:00.000Z",
  createdBy: "admin",
  verifiedAt: "",
  verifiedBy: "",
  gudang: "Gudang Karanggan",
  tanggal: "2026-12-28",
  noSj: "1234",
  noPo: "123",
  noKend: "123",
  kepada: "123",
  alamat: "123",
  lines: sampleLines,
  skusDriveUrl: "https://drive.example/skus",
  skulDriveUrl: "",
  revisionDriveUrl: "",
  revisionCount: 0,
};

describe("outbound sj sheet columns", () => {
  it("maps every line field to its own column", () => {
    const rows = outboundSjDocumentToSheetRows(sampleDoc);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.slice(13, 21)).toEqual([
      "120 DUS",
      "30 PCS",
      "PET BR 20ml N18 Biru D TM",
      "150 PCS",
      "",
      "PETBR20N18BRUDTM",
      "PET BR 20ml N18 Biru D TM",
      "Tidak",
    ]);
    expect(rows[1]?.[15]).toBe("PET BR 60ml N24 Hijau");
    expect(rows[1]?.[20]).toBe("Ya");
    expect(rows[0]?.[0]).toBe(rows[1]?.[0]);
  });

  it("reads grouped rows back into one document", () => {
    const parsed = parseOutboundSjSheetRows(outboundSjDocumentToSheetRows(sampleDoc));
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.lines).toEqual(sampleLines);
    expect(parsed[0]?.skusDriveUrl).toBe("https://drive.example/skus");
  });

  it("still reads packed legacy cells", () => {
    const legacy = parseLegacyOutboundSjRow(2, [
      "OSJ-OLD",
      "SKUL",
      "2026-12-28T00:00:00.000Z",
      "admin",
      "",
      "",
      "Gudang Karanggan",
      "2026-11-17",
      "1234",
      "123",
      "123",
      "123",
      "123",
      "120 DUS | 30 PCS | PET BR 20ml N18 Biru D TM | 150 PCS |  | PETBR20N18BRU | PETBR20N18BRUDTM | Tidak",
      "https://drive.example/skus",
      "",
      "",
      "0",
    ]);
    expect(legacy?.lines[0]?.namaBarang).toBe("PET BR 20ml N18 Biru D TM");
    expect(legacy?.lines[0]?.skus).toBe("PETBR20N18BRU");
    expect(parsePackedOutboundSjLinesCell(JSON.stringify(sampleLines))[0]?.jumlah).toBe("150 PCS");
    expect(isOutboundSjColumnLayout(["doc_id", "", "", "", "", "", "", "", "", "", "", "", "", "barang"])).toBe(false);
    expect(
      isOutboundSjColumnLayout([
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
      ])
    ).toBe(false);
  });
});
