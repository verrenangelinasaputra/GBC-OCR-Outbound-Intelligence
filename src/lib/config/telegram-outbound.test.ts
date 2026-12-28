import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  resetTelegramOutboundChatIdCache,
  resolveTelegramOutboundChatId,
  telegramOutboundNotifyEnabled,
} from "./telegram-outbound";

describe("telegram outbound chat map", () => {
  const prevIds = process.env.TELEGRAM_OUTBOUND_GUDANG_CHAT_IDS;
  const prevNotify = process.env.TELEGRAM_OUTBOUND_NOTIFY;
  const prevToken = process.env.TELEGRAM_BOT_TOKEN;
  const prevOutboundToken = process.env.TELEGRAM_OUTBOUND_BOT_TOKEN;
  const prevCustomer = process.env.TELEGRAM_OUTBOUND_CUSTOMER_CHAT_ID;

  beforeEach(() => {
    process.env.TELEGRAM_OUTBOUND_GUDANG_CHAT_IDS = JSON.stringify({
      "Gudang Karanggan": "-5128090108",
      "Gudang Kediri": "-5361037358",
      Customer: "-5379609073",
    });
    process.env.TELEGRAM_BOT_TOKEN = "test-token";
    delete process.env.TELEGRAM_OUTBOUND_BOT_TOKEN;
    delete process.env.TELEGRAM_OUTBOUND_NOTIFY;
    resetTelegramOutboundChatIdCache();
  });

  afterEach(() => {
    restore("TELEGRAM_OUTBOUND_GUDANG_CHAT_IDS", prevIds);
    restore("TELEGRAM_OUTBOUND_NOTIFY", prevNotify);
    restore("TELEGRAM_BOT_TOKEN", prevToken);
    restore("TELEGRAM_OUTBOUND_BOT_TOKEN", prevOutboundToken);
    restore("TELEGRAM_OUTBOUND_CUSTOMER_CHAT_ID", prevCustomer);
    resetTelegramOutboundChatIdCache();
  });

  it("resolves warehouse and customer chat ids", () => {
    expect(resolveTelegramOutboundChatId("Gudang Karanggan")).toBe("-5128090108");
    expect(resolveTelegramOutboundChatId("Gudang Kediri")).toBe("-5361037358");
    expect(resolveTelegramOutboundChatId("Customer")).toBe("-5379609073");
  });

  it("returns null for unknown destination", () => {
    expect(resolveTelegramOutboundChatId("Gudang Tidak Ada")).toBeNull();
  });

  it("resolves Customer from TELEGRAM_OUTBOUND_CUSTOMER_CHAT_ID", () => {
    process.env.TELEGRAM_OUTBOUND_GUDANG_CHAT_IDS = JSON.stringify({
      "Gudang Barata": "-5312843767",
    });
    process.env.TELEGRAM_OUTBOUND_CUSTOMER_CHAT_ID = "-5379609073";
    resetTelegramOutboundChatIdCache();
    expect(resolveTelegramOutboundChatId("Customer")).toBe("-5379609073");
  });

  it("is enabled when token and chat map exist", () => {
    expect(telegramOutboundNotifyEnabled()).toBe(true);
  });

  it("can be turned off", () => {
    process.env.TELEGRAM_OUTBOUND_NOTIFY = "false";
    expect(telegramOutboundNotifyEnabled()).toBe(false);
  });
});

function restore(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
