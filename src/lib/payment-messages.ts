export type PaymentMessageKey =
  | "invalidPhone"
  | "requestSent"
  | "cancelled"
  | "timeout"
  | "insufficientFunds"
  | "systemError"
  | "success";

export const paymentMessages: Record<PaymentMessageKey, string> = {
  invalidPhone: "Please enter a valid M-PESA number, e.g. 0712 345 678.",
  requestSent:
    "Payment request sent to your phone. Please enter your M-PESA PIN to complete payment.",
  cancelled: "Payment was cancelled on your phone. No money was deducted. Please try again.",
  timeout: "We did not receive confirmation. No money was deducted. Please try again.",
  insufficientFunds:
    "Payment could not be completed due to insufficient funds. Please top up and try again.",
  systemError:
    "We are unable to process payments at the moment. Please try again in a few minutes.",
  success:
    "Payment successful. Thank you for shopping with Sweet Serenity. Your order has been confirmed.",
};

export function getPaymentMessageForError(error: unknown): PaymentMessageKey {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (/insufficient|not enough funds|low balance/i.test(message)) return "insufficientFunds";
  if (/cancel|abandon|declin/i.test(message)) return "cancelled";
  if (/timeout|timed out|no confirmation/i.test(message)) return "timeout";
  if (/invalid phone|phone number format/i.test(message)) return "invalidPhone";
  return "systemError";
}

export function getPaymentMessageForFailure(failure: unknown): PaymentMessageKey {
  if (failure === "cancelled") return "cancelled";
  if (failure === "insufficient_funds") return "insufficientFunds";
  return "systemError";
}
