import {
  SUPPLIER_CUSTOMER_DESTINATION,
  SUPPLIER_GUDANG_WAREHOUSE_OPTIONS,
} from "@/lib/config/supplier-gudang";

function parseOutboundChatIdMap(): Map<string, string> {
  const map = new Map<string, string>();
  const rawJson = process.env.TELEGRAM_OUTBOUND_GUDANG_CHAT_IDS?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, string | number>;
      for (const [key, value] of Object.entries(parsed)) {
        const gudang = key.trim();
        const chatId = String(value).trim();
        if (gudang && chatId) map.set(gudang, chatId);
      }
    } catch {
      console.warn("[telegram] TELEGRAM_OUTBOUND_GUDANG_CHAT_IDS bukan JSON valid");
    }
  }

  for (const gudang of SUPPLIER_GUDANG_WAREHOUSE_OPTIONS) {
    const envKey = `TELEGRAM_OUTBOUND_CHAT_${gudang.replace(/\s+/g, "_").toUpperCase()}`;
    const fromEnv = process.env[envKey]?.trim();
    if (fromEnv) map.set(gudang, fromEnv);
  }

  if (!map.has(SUPPLIER_CUSTOMER_DESTINATION)) {
    const customerChat = process.env.TELEGRAM_OUTBOUND_CUSTOMER_CHAT_ID?.trim();
    if (customerChat) map.set(SUPPLIER_CUSTOMER_DESTINATION, customerChat);
  }

  return map;
}

let cachedMap: Map<string, string> | null = null;

export function resetTelegramOutboundChatIdCache(): void {
  cachedMap = null;
}

export function getTelegramOutboundChatIds(): Map<string, string> {
  if (!cachedMap) cachedMap = parseOutboundChatIdMap();
  return cachedMap;
}

function stripEnvQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getTelegramOutboundBotToken(): string | null {
  const outbound = stripEnvQuotes(process.env.TELEGRAM_OUTBOUND_BOT_TOKEN ?? "");
  if (outbound) return outbound;
  const shared = stripEnvQuotes(process.env.TELEGRAM_BOT_TOKEN ?? "");
  return shared || null;
}

export function telegramOutboundNotifyEnabled(): boolean {
  if (process.env.TELEGRAM_OUTBOUND_NOTIFY?.trim().toLowerCase() === "false") return false;
  if (!getTelegramOutboundBotToken()) return false;
  return getTelegramOutboundChatIds().size > 0;
}

export function resolveTelegramOutboundChatId(gudang: string): string | null {
  const label = gudang.trim();
  if (!label) return null;
  const map = getTelegramOutboundChatIds();
  if (map.has(label)) return map.get(label)!;
  if (label === SUPPLIER_CUSTOMER_DESTINATION) {
    return (
      map.get(SUPPLIER_CUSTOMER_DESTINATION) ??
      process.env.TELEGRAM_OUTBOUND_CUSTOMER_CHAT_ID?.trim() ??
      null
    );
  }
  return null;
}
