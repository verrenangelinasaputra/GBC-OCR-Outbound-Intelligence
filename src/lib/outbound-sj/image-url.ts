import type { OutboundSjDocument, OutboundSjHeader, OutboundSjLine } from "@/lib/outbound-sj/types";

export function outboundSjImageSrc(
  doc: Pick<OutboundSjDocument, "docId" | "status" | "verifiedAt" | "lines">,
  previewLines?: OutboundSjLine[],
  previewHeader?: OutboundSjHeader
): string {
  const lines = previewLines ?? doc.lines;
  const stamp = [
    doc.status,
    doc.verifiedAt,
    previewHeader
      ? [previewHeader.gudang, previewHeader.tanggal, previewHeader.noSj, previewHeader.noPo, previewHeader.noKend, previewHeader.kepada, previewHeader.alamat].join(":")
      : "",
    lines.map((line) => `${line.namaBarang}:${line.skuLengkap ?? ""}`).join(";"),
  ].join("|");
  const params = new URLSearchParams({ v: stamp });
  if (previewLines) {
    params.set(
      "previewLines",
      JSON.stringify(
        previewLines.map((line) => ({
          skuLengkap: line.skuLengkap ?? "",
          namaBarang: line.namaBarang,
        }))
      )
    );
  }
  if (previewHeader) {
    params.set("previewHeader", JSON.stringify(previewHeader));
  }
  return `/api/outbound-sj/${doc.docId}/image?${params.toString()}`;
}
