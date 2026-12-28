"use client";

import { useState } from "react";
import { OutboundSjCompleteSkulNames } from "@/components/outbound-sj/outbound-sj-complete-skul-names";
import { OutboundSjDetailActions } from "@/components/outbound-sj/outbound-sj-detail-actions";
import { OutboundSjMainVerifyPanel } from "@/components/outbound-sj/outbound-sj-main-verify-panel";
import { OutboundSjRevisionEditor } from "@/components/outbound-sj/outbound-sj-revision-editor";
import { OutboundSjStatusBadge } from "@/components/outbound-sj/outbound-sj-status-badge";
import { outboundSjImageSrc } from "@/lib/outbound-sj/image-url";
import type { OutboundSjDocument, OutboundSjHeader, OutboundSjLine } from "@/lib/outbound-sj/types";

export function OutboundSjDocumentDetail({
  doc,
  mode,
  username,
  isSuperAdmin,
}: {
  doc: OutboundSjDocument;
  mode: "cabang" | "utama";
  username: string;
  isSuperAdmin: boolean;
}) {
  const [previewLines, setPreviewLines] = useState<OutboundSjLine[] | null>(null);
  const [previewHeader, setPreviewHeader] = useState<OutboundSjHeader | null>(null);
  const showVerify = mode === "utama" && doc.status === "SKUS_SUBMITTED";
  const showCompleteSkulNames =
    mode === "utama" &&
    doc.status === "SKUL" &&
    doc.lines.some((line) => !line.unavailable && !String(line.skuLengkap ?? "").trim());
  const showRevisionEditor =
    mode === "cabang" &&
    doc.status === "SKUS_REVISION_REQUESTED" &&
    (doc.createdBy === username || isSuperAdmin);

  return (
    <div className="space-y-4">
      <OutboundSjStatusBadge status={doc.status} revisionCount={doc.revisionCount} />
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-500">Gudang</dt>
          <dd className="font-medium">{doc.gudang}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Tanggal</dt>
          <dd className="font-medium">{doc.tanggal}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Penerima</dt>
          <dd className="font-medium">{doc.kepada}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Dibuat oleh</dt>
          <dd className="font-medium">{doc.createdBy}</dd>
        </div>
        {doc.skusDriveUrl ? (
          <div className="sm:col-span-2">
            <dt className="text-slate-500">Drive (SKUS)</dt>
            <dd>
              <a href={doc.skusDriveUrl} target="_blank" rel="noreferrer" className="text-sm text-blue-600 hover:underline">
                Buka folder / file di Google Drive
              </a>
            </dd>
          </div>
        ) : null}
      </dl>
      {showVerify ? (
        <OutboundSjMainVerifyPanel doc={doc} onLinesChange={setPreviewLines} onHeaderChange={setPreviewHeader} />
      ) : null}
      {showCompleteSkulNames ? <OutboundSjCompleteSkulNames doc={doc} /> : null}
      {showRevisionEditor ? <OutboundSjRevisionEditor doc={doc} /> : null}
      <OutboundSjDetailActions doc={doc} allowSubmit={mode === "cabang"} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={outboundSjImageSrc(doc, previewLines ?? undefined, previewHeader ?? undefined)}
        alt={`Preview surat keluar ${doc.noSj}`}
        className="max-w-full rounded-xl border border-slate-200 shadow-sm"
      />
    </div>
  );
}
