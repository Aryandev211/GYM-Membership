import { describe, expect, it } from "vitest";
import { createReceiptHtml, formatReceiptAmount } from "./receipts";

describe("payment receipts", () => {
  it("formats paise as INR and rejects invalid payment amounts", () => {
    expect(formatReceiptAmount(125050)).toBe("₹1,250.50");
    expect(() => formatReceiptAmount(0)).toThrow("Receipt amount is invalid.");
    expect(() => formatReceiptAmount(12.5)).toThrow("Receipt amount is invalid.");
  });

  it("escapes untrusted receipt fields in the printable invoice", () => {
    const html = createReceiptHtml({
      receiptNumber: "ord-1",
      planName: "<script>alert(1)</script>",
      paidAt: "2026-12-30T12:00:00.000Z",
      amountPaise: 100,
      paymentId: "pay&1",
    });
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("pay&amp;1");
    expect(html).not.toContain("<script>");
  });
});
