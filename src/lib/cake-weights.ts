export const KG_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5] as const;

const greatestCommonDivisor = (left: number, right: number): number =>
  right === 0 ? left : greatestCommonDivisor(right, left % right);

export function parseCustomKg(value: string): number | undefined {
  const parsed = Number(value.trim());
  return Number.isFinite(parsed) && parsed >= 0.25 ? parsed : undefined;
}

export function formatKgFraction(value: number): string {
  const decimal = String(value);
  const decimalPlaces = decimal.split(".")[1]?.length ?? 0;
  const denominator = 10 ** decimalPlaces;
  const numerator = Math.round(value * denominator);
  const divisor = greatestCommonDivisor(numerator, denominator);
  const reducedNumerator = numerator / divisor;
  const reducedDenominator = denominator / divisor;
  const whole = Math.floor(reducedNumerator / reducedDenominator);
  const remainder = reducedNumerator % reducedDenominator;

  if (remainder === 0) return String(whole);
  const fraction = `${remainder}/${reducedDenominator}`;
  return whole > 0 ? `${whole} ${fraction}` : fraction;
}

export const formatKgDecimal = (value: number): string => String(value);
export const formatKgLabel = (value: number): string => `${formatKgFraction(value)} Kg`;
export const formatKgDetails = (value: number): string =>
  `${formatKgLabel(value)} (${formatKgDecimal(value)} Kg)`;
export const formatOrderSize = (
  size?: string,
  weightKg?: number | null,
  includeDecimal = false,
): string =>
  weightKg != null
    ? includeDecimal
      ? formatKgDetails(weightKg)
      : formatKgLabel(weightKg)
    : (size ?? "—");
export const calculateKgPrice = (basePrice: number, kg: number): number =>
  Math.round(basePrice * kg);

export function kgPriceBreakdown(basePrice: number, kg: number): string {
  return `KSh ${basePrice.toLocaleString("en-KE")} x ${formatKgLabel(kg)} = KSh ${calculateKgPrice(basePrice, kg).toLocaleString("en-KE")}`;
}

export function getCakePricing(slug: string, basePrice: number, kg = 1) {
  if (slug === "cupcakes") {
    return { size: "Box of 6", price: basePrice, basePrice };
  }
  return {
    size: formatKgLabel(kg),
    price: calculateKgPrice(basePrice, kg),
    basePrice,
    weightKg: kg,
  };
}
