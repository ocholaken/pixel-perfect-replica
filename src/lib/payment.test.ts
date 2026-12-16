import { describe, expect, it } from "vitest";
import { normalizeMpesaPhone } from "./payment";

describe("normalizeMpesaPhone", () => {
  it.each([
    ["0712345678", "254712345678"],
    ["0112345678", "254112345678"],
    ["+254712345678", "254712345678"],
    ["254712345678", "254712345678"],
    ["+254112345678", "254112345678"],
    ["254112345678", "254112345678"],
    [" 0712 345 678 ", "254712345678"],
    [" 0112 345 678 ", "254112345678"],
  ])("normalizes %s", (phone, expected) => {
    expect(normalizeMpesaPhone(phone)).toBe(expected);
  });

  it.each(["071234567", "011234567", "0212345678", "+0712345678", "25471234567890"])(
    "rejects invalid phone %s",
    (phone) => {
      expect(normalizeMpesaPhone(phone)).toBeNull();
    },
  );
});
