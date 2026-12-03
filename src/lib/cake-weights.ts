export const KG_OPTIONS = [0.25, 0.5, 1, 2, 3, 5] as const;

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
): string => {
  const parsedSize = size?.match(/^(\d+(?:\.\d+)?)\s*Kg$/i);
  const kg = weightKg ?? (parsedSize ? Number(parsedSize[1]) : undefined);
  if (kg === undefined) return size ?? "—";
  return includeDecimal ? formatKgDetails(kg) : formatKgLabel(kg);
};
export const calculateKgPrice = (basePrice: number, kg: number): number =>
  Math.round(basePrice * kg);

export function kgPriceBreakdown(basePrice: number, kg: number): string {
  return `KSh ${basePrice.toLocaleString("en-KE")} x ${formatKgLabel(kg)} = KSh ${calculateKgPrice(basePrice, kg).toLocaleString("en-KE")}`;
}

export function readSizePrices(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const stored = value as { kgPrices?: unknown };
  if (!stored.kgPrices || typeof stored.kgPrices !== "object" || Array.isArray(stored.kgPrices))
    return {};
  return Object.fromEntries(
    Object.entries(stored.kgPrices).filter(
      ([, price]) => typeof price === "number" && Number.isFinite(price) && price >= 0,
    ),
  );
}

export function writeSizePrices(existing: unknown, prices: Record<string, number | undefined>) {
  const previousSizes = Array.isArray(existing)
    ? existing
    : existing && typeof existing === "object" && !Array.isArray(existing)
      ? (existing as { previousSizes?: unknown }).previousSizes
      : undefined;
  const kgPrices = Object.fromEntries(
    Object.entries(prices).filter(
      ([, price]) => typeof price === "number" && Number.isFinite(price) && price >= 0,
    ),
  );
  return { ...(previousSizes === undefined ? {} : { previousSizes }), kgPrices };
}

export function getCakePricing(
  slug: string,
  basePrice: number,
  kg: number,
  sizePrices: Record<string, number> = {},
) {
  const explicitPrice = sizePrices[String(kg)];
  return {
    size: formatKgLabel(kg),
    price: explicitPrice ?? calculateKgPrice(basePrice, kg),
    basePrice,
    weightKg: kg,
  };
}
