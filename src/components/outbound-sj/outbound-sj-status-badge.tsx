import type { OutboundSjStatus } from "@/lib/outbound-sj/types";

export const OUTBOUND_SJ_LIST_STATUS_LABEL: Record<OutboundSjStatus, string> = {
  SKUS_DRAFT: "Draft",
  SKUS_SUBMITTED: "Dikirim ke gudang utama",
  SKUS_REVISION_REQUESTED: "Revisi dari gudang utama",
  SKUL: "SKUL disetujui",
};

const STATUS_CLASS: Record<OutboundSjStatus, string> = {
  SKUS_DRAFT: "border-slate-300 bg-slate-100 text-slate-700",
  SKUS_SUBMITTED: "border-blue-300 bg-blue-50 text-blue-800",
  SKUS_REVISION_REQUESTED: "border-amber-300 bg-amber-50 text-amber-900",
  SKUL: "border-green-300 bg-green-50 text-green-800",
};

export function OutboundSjStatusBadge({
  status,
  revisionCount,
}: {
  status: OutboundSjStatus;
  revisionCount?: number;
}) {
  const label =
    status === "SKUS_REVISION_REQUESTED" && revisionCount
      ? `${OUTBOUND_SJ_LIST_STATUS_LABEL[status]} · ke-${revisionCount}`
      : OUTBOUND_SJ_LIST_STATUS_LABEL[status];

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[status]}`}
    >
      {label}
    </span>
  );
}
