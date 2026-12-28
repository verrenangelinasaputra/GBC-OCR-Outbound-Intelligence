import { describe, expect, it } from "vitest";
import { isOutboundDestination, SUPPLIER_GUDANG_OPTIONS } from "@/lib/config/supplier-gudang";
import {
  OUTBOUND_DRIVE_FINALISASI_FOLDER,
  OUTBOUND_DRIVE_PENGECEKKAN_FOLDER,
  outboundDriveStageFolderName,
  outboundDriveStageForFileName,
} from "@/lib/outbound-sj/drive-folders";

describe("outbound drive folders", () => {
  it("puts pengecekkan and finalisasi in separate folders", () => {
    expect(outboundDriveStageFolderName("pengecekkan")).toBe(OUTBOUND_DRIVE_PENGECEKKAN_FOLDER);
    expect(outboundDriveStageFolderName("finalisasi")).toBe(OUTBOUND_DRIVE_FINALISASI_FOLDER);
    expect(OUTBOUND_DRIVE_PENGECEKKAN_FOLDER).toBe("Pengecekkan SKUS");
    expect(OUTBOUND_DRIVE_FINALISASI_FOLDER).toBe("Finalisasi SKUS");
    expect(outboundDriveStageForFileName("PENGECEKKAN SURAT KELUAR_2026-11-17_1234_Gudang Karanggan.png")).toBe(
      "pengecekkan"
    );
    expect(outboundDriveStageForFileName("SURAT KELUAR_2026-11-17_1234_Gudang Karanggan.png")).toBe("finalisasi");
  });

  it("accepts Customer as an outbound Drive destination", () => {
    expect(SUPPLIER_GUDANG_OPTIONS).toContain("Customer");
    expect(isOutboundDestination("Customer")).toBe(true);
    expect(isOutboundDestination("Gudang Karanggan")).toBe(true);
    expect(isOutboundDestination("Unknown")).toBe(false);
  });
});
