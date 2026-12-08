import { describe, it, expect } from "vitest";
import { buildUpiUri, parseAmount, isValidUpiId, formatINR } from "../src/upi.js";

const limits = { min: 10, max: 100000 };

describe("isValidUpiId", () => {
  it("accepts handle@bank", () => expect(isValidUpiId("grassrootsjustice.legalfund@sbi")).toBe(true));
  it("rejects missing bank", () => expect(isValidUpiId("someone")).toBe(false));
  it("rejects spaces", () => expect(isValidUpiId("a b@sbi")).toBe(false));
});

describe("parseAmount", () => {
  it("parses Indian grouping", () => expect(parseAmount("1,00,000", limits)).toEqual({ ok: true, value: 100000 }));
  it("strips rupee sign", () => expect(parseAmount("₹ 500", limits).value).toBe(500));
  it("rounds to paise", () => expect(parseAmount("99.999", limits).value).toBe(100));
  it("rejects empty", () => expect(parseAmount("", limits).ok).toBe(false));
  it("rejects below min", () => expect(parseAmount("5", limits).ok).toBe(false));
  it("rejects above max", () => expect(parseAmount("100001", limits).ok).toBe(false));
  it("rejects text", () => expect(parseAmount("abc", limits).ok).toBe(false));
});

describe("buildUpiUri", () => {
  it("builds an encoded link with two-decimal amount", () => {
    expect(
      buildUpiUri({ upiId: "fund@sbi", payeeName: "Grassroots Justice PIL Fund", amount: 500, note: "PIL legal fund" })
    ).toBe("upi://pay?pa=fund@sbi&pn=Grassroots%20Justice%20PIL%20Fund&am=500.00&cu=INR&tn=PIL%20legal%20fund");
  });
  it("throws on an invalid UPI ID", () => {
    expect(() => buildUpiUri({ upiId: "bad", payeeName: "x", amount: 1 })).toThrow();
  });
});

describe("formatINR", () => {
  it("uses lakh grouping", () => expect(formatINR(150000)).toBe("₹1,50,000"));
});
