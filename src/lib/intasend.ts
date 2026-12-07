export type PaymentStatus = "paid" | "pending" | "failed";

export function normalizeMpesaPhone(value: string): string | null {
  const phone = value.replace(/[\s()-]/g, "");
  const normalized = phone.startsWith("+") ? phone.slice(1) : phone;
  const international = normalized.startsWith("0") ? `254${normalized.slice(1)}` : normalized;

  return /^2547\d{8}$/.test(international) ? international : null;
}

export function normalizePaymentStatus(value: unknown): PaymentStatus {
  const state = String(value ?? "")
    .trim()
    .toLowerCase();
  if (["complete", "completed", "paid", "success", "successful"].includes(state)) {
    return "paid";
  }
  if (["failed", "cancelled", "canceled", "rejected", "error"].includes(state)) {
    return "failed";
  }
  return "pending";
}

export function readInvoicePayload(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const payload = value as Record<string, unknown>;

  for (const key of ["invoice", "data", "payment"]) {
    const nested = payload[key];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      return nested as Record<string, unknown>;
    }
  }

  return payload;
}
