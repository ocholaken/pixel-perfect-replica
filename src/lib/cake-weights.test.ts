import { describe, expect, it } from "vitest";
import {
  formatKgDetails,
  formatKgLabel,
  formatOrderSize,
  getCakePricing,
  kgPriceBreakdown,
  parseCustomKg,
  readSizePrices,
  writeSizePrices,
  KG_OPTIONS,
} from "./cake-weights";

describe("cake weight pricing", () => {
  it("formats decimal kg amounts as simplified fractions", () => {
    expect(formatKgLabel(0.25)).toBe("1/4 Kg");
    expect(formatKgLabel(0.75)).toBe("3/4 Kg");
    expect(formatKgLabel(1.25)).toBe("1 1/4 Kg");
    expect(formatKgDetails(1.5)).toBe("1 1/2 Kg (1.5 Kg)");
    expect(formatKgLabel(2.25)).toBe("2 1/4 Kg");
    expect(formatOrderSize("0.5 Kg")).toBe("1/2 Kg");
    expect(formatOrderSize("0.5 Kg", null, true)).toBe("1/2 Kg (0.5 Kg)");
  });

  it("calculates a weighted price from the one-kilogram base price", () => {
    expect(KG_OPTIONS).toEqual([0.25, 0.5, 1, 2, 3, 5]);
    expect(getCakePricing("erica-daisy", 2000, 0.5).price).toBe(1000);
    expect(getCakePricing("erica-daisy", 2000, 1.25).price).toBe(2500);
    expect(getCakePricing("erica-daisy", 2000, 1.5).price).toBe(3000);
    expect(getCakePricing("erica-daisy", 2000, 2.5).price).toBe(5000);
    expect(kgPriceBreakdown(2000, 1.5)).toBe("KSh 2,000 x 1 1/2 Kg = KSh 3,000");
  });

  it("uses configured prices per size and falls back to the base per-Kg price", () => {
    expect(getCakePricing("erica-daisy", 2000, 1.5, { "1.5": 2800 }).price).toBe(2800);
    expect(getCakePricing("erica-daisy", 2000, 1.5, { "1": 2500 }).price).toBe(3000);
    const stored = writeSizePrices(["6 inch", "8 inch"], { "1.5": 2800 });
    expect(stored).toEqual({ previousSizes: ["6 inch", "8 inch"], kgPrices: { "1.5": 2800 } });
    expect(readSizePrices(stored)).toEqual({ "1.5": 2800 });
  });

  it("parses custom decimal weights and prices every cake by selected Kg", () => {
    expect(parseCustomKg("0.25")).toBe(0.25);
    expect(parseCustomKg("1.5")).toBe(1.5);
    expect(parseCustomKg("0")).toBeUndefined();
    expect(parseCustomKg("0.1")).toBeUndefined();
    expect(getCakePricing("cupcakes", 1800, 1.5).price).toBe(2700);
  });
});
