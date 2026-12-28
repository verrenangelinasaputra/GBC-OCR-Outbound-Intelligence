import type { OutboundSjLine } from "@/lib/outbound-sj/types";

export type ParsedOutboundQty = {
  qty: number;
  unit: string;
};

function parseIndonesianNumber(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(text)) {
    const normalized = text.replace(/\./g, "").replace(",", ".");
    const value = Number(normalized);
    return Number.isFinite(value) ? value : null;
  }
  if (/^\d+(?:,\d+)?$/.test(text)) {
    const value = Number(text.replace(",", "."));
    return Number.isFinite(value) ? value : null;
  }
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const value = Number(text);
    return Number.isFinite(value) ? value : null;
  }
  return null;
}

export function parseOutboundQty(raw: string): ParsedOutboundQty | null {
  const text = raw.trim();
  if (!text) return null;
  const match = text.match(/^([0-9][0-9.,]*)\s*(.*)$/);
  if (!match) return null;
  const qty = parseIndonesianNumber(match[1] ?? "");
  if (qty == null) return null;
  return { qty, unit: (match[2] ?? "").trim() };
}

function formatQty(qty: number): string {
  return qty.toLocaleString("id-ID", { maximumFractionDigits: 3 });
}

export function calculateOutboundSjJumlah(banyaknya: string, isi: string): string {
  const pack = parseOutboundQty(banyaknya);
  const content = parseOutboundQty(isi);
  if (!pack || !content) return "";
  const total = pack.qty * content.qty;
  const unit = content.unit || "PCS";
  return `${formatQty(total)} ${unit}`.trim();
}

export function withCalculatedOutboundSjJumlah(line: OutboundSjLine): OutboundSjLine {
  const jumlah = calculateOutboundSjJumlah(line.banyaknya, line.isi);
  return jumlah ? { ...line, jumlah } : line;
}
