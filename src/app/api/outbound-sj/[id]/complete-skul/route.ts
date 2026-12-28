import { jsonError, requireApiSession } from "@/lib/api/auth-context";
import { canAccessOutboundUtama } from "@/lib/outbound-sj/access";
import { uploadOutboundSkulSuratKeluarToDrive } from "@/lib/outbound-sj/drive-export";
import { getOutboundSjDocument, updateOutboundSjSkulLines } from "@/lib/outbound-sj/sheet-store";
import { applyCompleteSkulNames } from "@/lib/outbound-sj/skul-names";
import { notifyOutboundSjTelegram } from "@/lib/services/outbound-sj-telegram-notify";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiSession();
    if (!canAccessOutboundUtama(session.roles, session.allowedModules)) {
      return jsonError(new Error("FORBIDDEN"), 403);
    }
    const { id } = await ctx.params;
    const doc = await getOutboundSjDocument(id);
    if (!doc) return jsonError(new Error("Dokumen tidak ditemukan."), 404);
    if (doc.status !== "SKUL") {
      return jsonError(new Error("Hanya dokumen SKUL yang bisa dilengkapi namanya."), 400);
    }
    const body = await request.json().catch(() => ({}));
    const patches = Array.isArray(body.lines)
      ? body.lines.map((item: Record<string, unknown>) => ({
          lineIndex: Number(item.lineIndex ?? item.index ?? -1),
          skuLengkap: item.skuLengkap !== undefined ? String(item.skuLengkap) : undefined,
          namaBarang: item.namaBarang !== undefined ? String(item.namaBarang) : undefined,
        }))
      : [];
    const lines = await applyCompleteSkulNames(doc.lines, patches);
    const drive = await uploadOutboundSkulSuratKeluarToDrive({ ...doc, lines, status: "SKUL" });
    const updated = await updateOutboundSjSkulLines(id, lines, { skulDriveUrl: drive.fileUrl });
    try {
      await notifyOutboundSjTelegram({
        doc: updated,
        stage: "finalisasi_update",
        driveUrl: drive.fileUrl,
      });
    } catch (err) {
      console.error("[telegram] notifyOutboundSjTelegram finalisasi_update", err);
    }
    return Response.json({ document: updated, drive });
  } catch (e) {
    return jsonError(e);
  }
}
