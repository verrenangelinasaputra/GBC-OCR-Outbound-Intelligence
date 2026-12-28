import { jsonError, requireApiSession } from "@/lib/api/auth-context";
import {
  buildOutboundRevisionDriveFileName,
  buildOutboundSkulDriveFileName,
  buildOutboundSuratKeluarDriveFileName,
  OUTBOUND_SURAT_KELUAR_DRAFT_IMAGE_NAME,
} from "@/lib/outbound-sj/drive-export";
import { canAccessOutboundDocument, canAccessOutboundUtama } from "@/lib/outbound-sj/access";
import { getOutboundSjDocument } from "@/lib/outbound-sj/sheet-store";
import { applyOutboundSjHeader } from "@/lib/outbound-sj/sheet-store";
import { previewCompleteSkulNames } from "@/lib/outbound-sj/skul-names";
import { renderOutboundSuratKeluarPng } from "@/lib/outbound-sj/render";
import type { OutboundSjHeader } from "@/lib/outbound-sj/types";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiSession();
    if (!canAccessOutboundDocument(session.roles, session.allowedModules)) {
      return jsonError(new Error("FORBIDDEN"), 403);
    }
    const { id } = await ctx.params;
    const doc = await getOutboundSjDocument(id);
    if (!doc) return jsonError(new Error("Dokumen tidak ditemukan."), 404);
    const url = new URL(request.url);
    const previewRaw = url.searchParams.get("previewLines");
    const previewHeaderRaw = url.searchParams.get("previewHeader");
    let renderDoc = doc;
    if (canAccessOutboundUtama(session.roles, session.allowedModules)) {
      try {
        if (previewHeaderRaw) {
          renderDoc = applyOutboundSjHeader(renderDoc, JSON.parse(previewHeaderRaw) as Partial<OutboundSjHeader>);
        }
        if (previewRaw) {
          const preview = JSON.parse(previewRaw) as { skuLengkap?: string; namaBarang?: string }[];
          if (Array.isArray(preview)) {
            renderDoc = { ...renderDoc, lines: await previewCompleteSkulNames(renderDoc.lines, preview) };
          }
        }
      } catch {
        renderDoc = doc;
      }
    }
    const png = await renderOutboundSuratKeluarPng(renderDoc);
    const downloadName =
      doc.status === "SKUS_DRAFT"
        ? OUTBOUND_SURAT_KELUAR_DRAFT_IMAGE_NAME
        : doc.status === "SKUL"
          ? buildOutboundSkulDriveFileName(doc)
          : doc.status === "SKUS_REVISION_REQUESTED"
            ? buildOutboundRevisionDriveFileName(doc, doc.revisionCount || 1)
            : buildOutboundSuratKeluarDriveFileName(doc);
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, no-store",
        "Content-Disposition": `inline; filename="${downloadName.replace(/"/g, "")}"`,
      },
    });
  } catch (e) {
    return jsonError(e);
  }
}