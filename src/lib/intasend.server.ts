import { supabaseAdmin } from "../integrations/supabase/client.server";
import { normalizePaymentStatus, readInvoicePayload } from "./intasend";

const INTASEND_URL = "https://payment.intasend.com/api/v1";

type OrderPayment = {
  reference: string;
  subtotal: number;
  payment_status: string;
  payment_invoice_id: string | null;
  payment_api_ref: string | null;
};

export class PaymentLookupError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function requestIntaSend(
  url: string,
  init: RequestInit,
  secretKey: string,
): Promise<{ response: Response; payload: unknown }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${secretKey}`,
        Accept: "application/json",
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
    const text = await response.text();
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error("IntaSend returned an invalid response.");
    }
    return { response, payload };
  } finally {
    clearTimeout(timeout);
  }
}

export async function verifyAndSyncInvoice(invoiceId: string) {
  const secretKey = process.env["INTASEND_SECRET_KEY"]?.trim();
  if (!secretKey) throw new PaymentLookupError("Payments are not configured.", 503);

  const { data: order, error: orderError } = await supabaseAdmin
    .from("orders")
    .select("reference,subtotal,payment_status,payment_invoice_id,payment_api_ref")
    .eq("payment_invoice_id", invoiceId)
    .maybeSingle();
  if (orderError) throw new Error("The payment record could not be loaded.");
  if (!order) throw new PaymentLookupError("Payment not found.", 404);
  if (!order.reference) {
    throw new PaymentLookupError("The payment is not linked to an order reference.", 409);
  }

  const { response, payload } = await requestIntaSend(
    `${INTASEND_URL}/payment/status/?invoice_id=${encodeURIComponent(invoiceId)}`,
    { method: "GET" },
    secretKey,
  );
  if (!response.ok) {
    console.error("[IntaSend] Status lookup failed.", response.status);
    throw new PaymentLookupError("We could not confirm the payment status.", 502);
  }

  const invoice = readInvoicePayload(payload);
  if (!invoice || typeof invoice["state"] !== "string") {
    throw new PaymentLookupError("IntaSend returned an incomplete payment status.", 502);
  }
  if (typeof invoice["invoice_id"] === "string" && invoice["invoice_id"] !== invoiceId) {
    throw new PaymentLookupError("The payment reference could not be verified.", 502);
  }
  if (
    typeof invoice["api_ref"] === "string" &&
    order.payment_api_ref &&
    invoice["api_ref"] !== order.payment_api_ref
  ) {
    throw new PaymentLookupError("The payment reference does not match this order.", 502);
  }

  const providerAmount = Number(invoice["value"] ?? invoice["amount"]);
  if (
    Number.isFinite(providerAmount) &&
    providerAmount > 0 &&
    Math.round(providerAmount * 100) !== Math.round(Number(order.subtotal) * 100)
  ) {
    throw new PaymentLookupError("The payment amount does not match this order.", 502);
  }

  const state = invoice["state"];
  const paymentStatus = normalizePaymentStatus(state);
  if (paymentStatus !== "pending") {
    const { error } = await supabaseAdmin
      .from("orders")
      .update({ payment_status: paymentStatus })
      .eq("reference", order.reference);
    if (error) throw new Error("The payment status could not be saved.");
  }

  return {
    invoice_id: invoiceId,
    state,
    api_ref: typeof invoice["api_ref"] === "string" ? invoice["api_ref"] : order.payment_api_ref,
  };
}
