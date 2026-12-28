import { jsonError, requireApiSession } from "@/lib/api/auth-context";
import {
  uploadOutboundRevisionSuratKeluarToDrive,
  uploadOutboundSkulSuratKeluarToDrive,
} from "@/lib/outbound-sj/drive-export";
import {
  applyOutboundSjHeader,
  applyOutboundSjLinePatches,
  approveOutboundSjAsSkul,
  getOutboundSjDocument,
  requestOutboundSjRevision,
} from "@/lib/outbound-sj/sheet-store";
import { applyCompleteSkulNames } from "@/lib/outbound-sj/skul-names";
import type { OutboundSjHeader, OutboundSjLinePatch } from "@/lib/outbound-sj/types";
import { hasPermission } from "@/lib/rbac/permissions";
import { notifyOutboundSjTelegram } from "@/lib/services/outbound-sj-telegram-notify";

function parseHeader(raw: unknown): Partial<OutboundSjHeader> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  return {
    gudang: o.gudang !== undefined ? String(o.gudang) : undefined,
    tanggal: o.tanggal !== undefined ? String(o.tanggal) : undefined,
    noSj: o.noSj !== undefined ? String(o.noSj) : undefined,
    noPo: o.noPo !== undefined ? String(o.noPo) : undefined,
    noKend: o.noKend !== undefined ? String(o.noKend) : undefined,
    kepada: o.kepada !== undefined ? String(o.kepada) : undefined,
    alamat: o.alamat !== undefined ? String(o.alamat) : undefined,
  };
}

function parsePatches(raw: unknown): OutboundSjLinePatch[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const o = item as Record<string, unknown>;
    return {
      lineIndex: Number(o.lineIndex ?? o.index ?? -1),
      unavailable: o.unavailable !== undefined ? Boolean(o.unavailable) : undefined,
      keterangan: o.keterangan !== undefined ? String(o.keterangan) : undefined,
      skuLengkap: o.skuLengkap !== undefined ? String(o.skuLengkap) : undefined,
      namaBarang: o.namaBarang !== undefined ? String(o.namaBarang) : undefined,
    };
  });
}

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiSession();
    if (!hasPermission(session.roles, "outbound_sj_verify", "APPROVE", session.allowedModules)) {
      return jsonError(new Error("FORBIDDEN"), 403);
    }
    const { id } = await ctx.params;
    const body = await request.json().catch(() => ({}));
    const decision = String(body.decision ?? "approve").trim().toLowerCase();

    const docBefore = await getOutboundSjDocument(id);
    if (!docBefore) return jsonError(new Error("Dokumen tidak ditemukan."), 404);

    if (decision === "approve") {
      const header = parseHeader(body.header);
      const patched = applyOutboundSjLinePatches(docBefore, parsePatches(body.lines));
      const completeLines = await applyCompleteSkulNames(patched.lines, parsePatches(body.lines));
      const docForSkul = {
        ...applyOutboundSjHeader(patched, header),
        status: "SKUL" as const,
        lines: completeLines,
      };
      const drive = await uploadOutboundSkulSuratKeluarToDrive(docForSkul);
      const doc = await approveOutboundSjAsSkul(id, session.username, {
        skulDriveUrl: drive.fileUrl,
        lines: completeLines,
        header,
      });
      try {
        await notifyOutboundSjTelegram({
          doc,
          stage: "finalisasi",
          driveUrl: drive.fileUrl,
        });
      } catch (err) {
        console.error("[telegram] notifyOutboundSjTelegram finalisasi", err);
      }
      return Response.json({ document: doc, drive, decision: "approve" });
    }

    if (decision === "revise") {
      const patches = parsePatches(body.lines);
      const header = parseHeader(body.header);
      const nextSeq = (docBefore.revisionCount || 0) + 1;
      const patched = applyOutboundSjLinePatches(applyOutboundSjHeader(docBefore, header), patches);
      const drive = await uploadOutboundRevisionSuratKeluarToDrive(patched, nextSeq);
      const doc = await requestOutboundSjRevision(id, session.username, patches, {
        revisionDriveUrl: drive.fileUrl,
        header,
      });
      try {
        await notifyOutboundSjTelegram({
          doc,
          stage: "revisi",
          driveUrl: drive.fileUrl,
          revisionSequence: nextSeq,
        });
      } catch (err) {
        console.error("[telegram] notifyOutboundSjTelegram revisi", err);
      }
      return Response.json({ document: doc, drive, decision: "revise", revisionSequence: nextSeq });
    }

    return jsonError(new Error("decision harus approve atau revise"), 400);
  } catch (e) {
    return jsonError(e);
  }
}