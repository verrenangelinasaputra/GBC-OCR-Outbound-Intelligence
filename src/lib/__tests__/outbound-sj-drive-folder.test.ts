import { describe, expect, it } from "vitest";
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
});
