import { describe, expect, it } from "vitest";
import type { OutboundSjDocument } from "@/lib/outbound-sj/types";
import {
  buildOutboundTelegramMessageText,
  buildOutboundTelegramPhotoCaption,
  formatOutboundTelegramBarangLines,
} from "./telegram-outbound-message";

const sampleDoc: OutboundSjDocument = {
  rowNumber: 2,
  docId: "OSJ-TEST01",
  status: "SKUS_SUBMITTED",
  createdAt: "2026-12-28T00:00:00.000Z",
  createdBy: "gudang",
  verifiedAt: "",
  verifiedBy: "",
  gudang: "Gudang Karanggan",
  tanggal: "2026-12-28",
  noSj: "SK-1001",
  noPo: "PO-9",
  noKend: "B 1234 CD",
  kepada: "PT Contoh",
  alamat: "Jl. Contoh 1",
  lines: [
    {
      banyaknya: "2",
      isi: "10 PCS",
      namaBarang: "Teh Pucuk",
      jumlah: "20 PCS",
      keterangan: "",
      skuLengkap: "TEH PUCUK HARUM 350ML",
    },
  ],
  skusDriveUrl: "",
  skulDriveUrl: "",
  revisionDriveUrl: "",
  revisionCount: 0,
};

describe("telegram outbound message", () => {
  it("formats SKUS barang lines", () => {
    expect(formatOutboundTelegramBarangLines(sampleDoc.lines)).toEqual(["1. TEH PUCUK — 20 PCS"]);
  });

  it("uses complete SKUL names on finalisasi", () => {
    expect(formatOutboundTelegramBarangLines(sampleDoc.lines, { useSkulName: true })).toEqual([
      "1. TEH PUCUK HARUM 350ML — 20 PCS",
    ]);
  });

  it("builds pengecekkan text with drive link", () => {
    const text = buildOutboundTelegramMessageText({
      doc: sampleDoc,
      stage: "pengecekkan",
      driveUrl: "https://drive.google.com/file/d/abc/view",
    });
    expect(text).toContain("Pengecekkan SKUS");
    expect(text).toContain("Gudang Karanggan");
    expect(text).toContain("SK-1001");
    expect(text).toContain("TEH PUCUK");
    expect(text).toContain("https://drive.google.com/file/d/abc/view");
  });

  it("builds finalisasi text with SKUL names", () => {
    const text = buildOutboundTelegramMessageText({
      doc: { ...sampleDoc, status: "SKUL" },
      stage: "finalisasi",
    });
    expect(text).toContain("Finalisasi SKUS");
    expect(text).toContain("TEH PUCUK HARUM 350ML");
  });

  it("builds customer caption", () => {
    const caption = buildOutboundTelegramPhotoCaption({
      doc: { ...sampleDoc, gudang: "Customer", kepada: "PT ABC Retail" },
      stage: "pengecekkan",
    });
    expect(caption).toContain("Customer — PT ABC Retail");
    expect(caption).toContain("SK-1001");
  });
});
