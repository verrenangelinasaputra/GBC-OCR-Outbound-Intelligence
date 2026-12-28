export const OUTBOUND_DRIVE_PENGECEKKAN_FOLDER = "Pengecekkan SKUS";
export const OUTBOUND_DRIVE_FINALISASI_FOLDER = "Finalisasi SKUS";

export function outboundDriveStageFolderName(kind: "pengecekkan" | "finalisasi"): string {
  return kind === "finalisasi" ? OUTBOUND_DRIVE_FINALISASI_FOLDER : OUTBOUND_DRIVE_PENGECEKKAN_FOLDER;
}

export function outboundDriveStageForFileName(fileName: string): "pengecekkan" | "finalisasi" | null {
  const name = fileName.trim().toUpperCase();
  if (name.startsWith("SURAT KELUAR_")) return "finalisasi";
  if (name.startsWith("PENGECEKKAN SURAT KELUAR")) return "pengecekkan";
  return null;
}
