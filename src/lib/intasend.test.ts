import { describe, expect, it } from "vitest";
import { normalizeMpesaPhone, normalizePaymentStatus, readInvoicePayload } from "./intasend";

describe("normalizeMpesaPhone", () => {
  it.each([
    ["0712345678", "254712345678"],
    ["+254712345678", "254712345678"],
    ["254712345678", "254712345678"],
    [" 0712 345 678 ", "254712345678"],
  ])("normalizes %s", (phone, expected) => {
    expect(normalizeMpesaPhone(phone)).toBe(expected);
  });

  it.each(["071234567", "0112345678", "254112345678", "25471234567890"])(
    "rejects invalid phone %s",
    (phone) => {
      expect(normalizeMpesaPhone(phone)).toBeNull();
    },
  );
});

describe("normalizePaymentStatus", () => {
  it.each([
    ["COMPLETE", "paid"],
    ["successful", "paid"],
    ["PENDING", "pending"],
    ["FAILED", "failed"],
    ["CANCELLED", "failed"],
  ] as const)("maps %s to %s", (state, expected) => {
    expect(normalizePaymentStatus(state)).toBe(expected);
  });
});

describe("readInvoicePayload", () => {
  it("reads a nested invoice response", () => {
    expect(readInvoicePayload({ invoice: { invoice_id: "invoice-1" } })).toEqual({
      invoice_id: "invoice-1",
    });
  });

  it("rejects non-object responses", () => {
    expect(readInvoicePayload(null)).toBeNull();
    expect(readInvoicePayload([])).toBeNull();
  });
});
