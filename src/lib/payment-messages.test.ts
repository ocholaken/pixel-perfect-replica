import { describe, expect, it } from "vitest";
import {
  getPaymentMessageForError,
  getPaymentMessageForFailure,
  paymentMessages,
} from "./payment-messages";

describe("payment customer messages", () => {
  it("maps technical errors to approved customer-safe messages", () => {
    expect(getPaymentMessageForError(new Error("Invalid phone number format"))).toBe(
      "invalidPhone",
    );
    expect(getPaymentMessageForError("Insufficient funds")).toBe("insufficientFunds");
    expect(getPaymentMessageForError("User cancelled the charge")).toBe("cancelled");
    expect(getPaymentMessageForError(new Error("Request timed out"))).toBe("timeout");
    expect(getPaymentMessageForError(new Error("Edge Function returned 500"))).toBe("systemError");
  });

  it("maps classified asynchronous failures without exposing provider details", () => {
    expect(getPaymentMessageForFailure("cancelled")).toBe("cancelled");
    expect(getPaymentMessageForFailure("insufficient_funds")).toBe("insufficientFunds");
    expect(getPaymentMessageForFailure("other")).toBe("systemError");
  });

  it("uses the supplied premium checkout copy", () => {
    expect(paymentMessages.invalidPhone).toBe(
      "Please enter a valid M-PESA number, e.g. 0712 345 678.",
    );
    expect(paymentMessages.requestSent).toBe(
      "Payment request sent to your phone. Please enter your M-PESA PIN to complete payment.",
    );
    expect(paymentMessages.cancelled).toBe(
      "Payment was cancelled on your phone. No money was deducted. Please try again.",
    );
    expect(paymentMessages.timeout).toBe(
      "We did not receive confirmation. No money was deducted. Please try again.",
    );
    expect(paymentMessages.insufficientFunds).toBe(
      "Payment could not be completed due to insufficient funds. Please top up and try again.",
    );
    expect(paymentMessages.systemError).toBe(
      "We are unable to process payments at the moment. Please try again in a few minutes.",
    );
    expect(paymentMessages.success).toBe(
      "Payment successful. Thank you for shopping with Sweet Serenity. Your order has been confirmed.",
    );
  });
});
