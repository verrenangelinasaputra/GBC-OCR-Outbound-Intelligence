import { readFileSync } from "node:fs";

function loadEnv() {
  const text = readFileSync(".env", "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnv();

const raw = process.env.TELEGRAM_OUTBOUND_GUDANG_CHAT_IDS?.trim();
const token = (process.env.TELEGRAM_OUTBOUND_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || "")
  .trim()
  .replace(/^"|"$/g, "");
if (!raw || !token) {
  console.error("Missing TELEGRAM_OUTBOUND_GUDANG_CHAT_IDS or Telegram bot token");
  process.exit(1);
}

const map = JSON.parse(raw);

for (const [gudang, chatId] of Object.entries(map)) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: `Tes koneksi GBC Outbound — ${gudang}\nPengecekkan SKUS dan Finalisasi SKUS akan dikirim ke grup ini.`,
    }),
  });
  const d = await res.json();
  console.log(`${gudang}: ${d.ok ? "OK" : d.description}`);
}
