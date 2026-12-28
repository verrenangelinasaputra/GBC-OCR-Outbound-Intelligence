import { describe, expect, it } from "vitest";
import { calculateOutboundSjJumlah, parseOutboundQty } from "@/lib/outbound-sj/qty";

describe("outbound sj jumlah", () => {
  it("multiplies banyaknya and isi", () => {
    expect(calculateOutboundSjJumlah("120 DUS", "30 PCS")).toBe("3.600 PCS");
    expect(calculateOutboundSjJumlah("10", "24 PCS")).toBe("240 PCS");
  });

  it("reads Indonesian thousand separators", () => {
    expect(parseOutboundQty("1.200 DUS")?.qty).toBe(1200);
    expect(calculateOutboundSjJumlah("1.200 DUS", "12 PCS")).toBe("14.400 PCS");
  });

  it("returns empty when either side is incomplete", () => {
    expect(calculateOutboundSjJumlah("120 DUS", "")).toBe("");
    expect(calculateOutboundSjJumlah("", "30 PCS")).toBe("");
  });
});
