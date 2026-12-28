import { jsonError, requireApiSession } from "@/lib/api/auth-context";
import { canAccessOutboundCabang, canAccessOutboundUtama } from "@/lib/outbound-sj/access";
import { createOutboundSjDocument, listOutboundSjDocuments } from "@/lib/outbound-sj/sheet-store";
import { withCalculatedOutboundSjJumlah } from "@/lib/outbound-sj/qty";
import type { OutboundSjCreateInput, OutboundSjLine } from "@/lib/outbound-sj/types";
import { isOutboundDestination } from "@/lib/config/supplier-gudang";
import { hasPermission } from "@/lib/rbac/permissions";

function parseLines(raw: unknown): OutboundSjLine[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const o = item as Record<string, unknown>;
    return withCalculatedOutboundSjJumlah({
      banyaknya: String(o.banyaknya ?? ""),
      isi: String(o.isi ?? ""),
      namaBarang: String(o.namaBarang ?? ""),
      jumlah: String(o.jumlah ?? ""),
      keterangan: String(o.keterangan ?? ""),
      skuLengkap: String(o.skuLengkap ?? ""),
      skus: String(o.skus ?? ""),
    });
  });
}

export async function GET(request: Request) {
  try {
    const session = await requireApiSession();
    const url = new URL(request.url);
    const scope = url.searchParams.get("scope") ?? "mine";
    const utamaScope = scope === "verify" || scope === "revision" || scope === "utama" || scope === "skul";
    const allowed = utamaScope
      ? canAccessOutboundUtama(session.roles, session.allowedModules)
      : canAccessOutboundCabang(session.roles, session.allowedModules);
    if (!allowed) {
      return jsonError(new Error("FORBIDDEN"), 403);
    }
    let docs = await listOutboundSjDocuments();
    if (scope === "verify") {
      docs = docs.filter((d) => d.status === "SKUS_SUBMITTED");
    } else if (scope === "revision") {
      docs = docs.filter((d) => d.status === "SKUS_REVISION_REQUESTED");
    } else if (scope === "skul") {
      docs = docs.filter((d) => d.status === "SKUL");
    } else if (scope === "mine") {
      docs = docs.filter((d) => d.createdBy === session.username);
    }
    return Response.json({ documents: docs });
  } catch (e) {
    return jsonError(e);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiSession();
    if (!hasPermission(session.roles, "outbound_sj", "CREATE", session.allowedModules)) {
      return jsonError(new Error("FORBIDDEN"), 403);
    }
    const body = await request.json();
    const input: OutboundSjCreateInput = {
      gudang: String(body.gudang ?? "").trim(),
      tanggal: String(body.tanggal ?? "").trim(),
      noSj: String(body.noSj ?? "").trim(),
      noPo: String(body.noPo ?? "").trim(),
      noKend: String(body.noKend ?? "").trim(),
      kepada: String(body.kepada ?? "").trim(),
      alamat: String(body.alamat ?? "").trim(),
      lines: parseLines(body.lines),
    };
    if (!input.gudang || !input.tanggal || !input.noSj || !input.kepada) {
      return jsonError(new Error("Gudang, tanggal, nomor SJ, dan penerima wajib diisi."), 400);
    }
    if (!isOutboundDestination(input.gudang)) {
      return jsonError(new Error("Pilih gudang atau Customer yang valid."), 400);
    }
    if (!input.lines.length) {
      return jsonError(new Error("Minimal satu baris barang."), 400);
    }
    const doc = await createOutboundSjDocument(input, session.username);
    return Response.json({ document: doc });
  } catch (e) {
    return jsonError(e);
  }
}