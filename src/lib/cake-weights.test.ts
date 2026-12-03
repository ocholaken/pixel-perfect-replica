import { describe, expect, it } from "vitest";
import {
  formatKgDetails,
  formatKgLabel,
  getCakePricing,
  kgPriceBreakdown,
  parseCustomKg,
} from "./cake-weights";

describe("cake weight pricing", () => {
  it("formats decimal kg amounts as simplified fractions", () => {
    expect(formatKgLabel(0.25)).toBe("1/4 Kg");
    expect(formatKgLabel(0.75)).toBe("3/4 Kg");
    expect(formatKgLabel(1.25)).toBe("1 1/4 Kg");
    expect(formatKgDetails(1.5)).toBe("1 1/2 Kg (1.5 Kg)");
    expect(formatKgLabel(2.25)).toBe("2 1/4 Kg");
  });

  it("calculates a weighted price from the one-kilogram base price", () => {
    expect(getCakePricing("erica-daisy", 2000, 0.5).price).toBe(1000);
    expect(getCakePricing("erica-daisy", 2000, 1.25).price).toBe(2500);
    expect(getCakePricing("erica-daisy", 2000, 1.5).price).toBe(3000);
    expect(getCakePricing("erica-daisy", 2000, 2.5).price).toBe(5000);
    expect(kgPriceBreakdown(2000, 1.5)).toBe("KSh 2,000 x 1 1/2 Kg = KSh 3,000");
  });

  it("parses custom decimal weights and keeps cupcakes priced per box", () => {
    expect(parseCustomKg("0.25")).toBe(0.25);
    expect(parseCustomKg("1.5")).toBe(1.5);
    expect(parseCustomKg("0")).toBeUndefined();
    expect(parseCustomKg("0.1")).toBeUndefined();
    expect(getCakePricing("cupcakes", 1800, 1.5)).toEqual({
      size: "Box of 6",
      price: 1800,
      basePrice: 1800,
    });
  });
});
