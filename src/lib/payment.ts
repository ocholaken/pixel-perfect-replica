export function normalizeMpesaPhone(value: string): string | null {
  const phone = value.replace(/[\s()-]/g, "");
  if (phone.startsWith("+") && !phone.startsWith("+254")) return null;
  const international = phone.startsWith("+") ? phone.slice(1) : phone;
  const normalized = /^0[17]\d{8}$/.test(international)
    ? `254${international.slice(1)}`
    : international;
  return /^254[17]\d{8}$/.test(normalized) ? normalized : null;
}
