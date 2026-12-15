import { createFileRoute } from "@tanstack/react-router";
import {
  normalizeMpesaPhone,
  normalizePaymentStatus,
  readIntaSendError,
  readInvoicePayload,
} from "../../lib/intasend";

const noStore = { "Cache-Control": "no-store" };
const INTASEND_URL = "https://api.intasend.com/api/v1";

function toAmount(value: unknown): number | null {
  const amount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function sameAmount(left: number, right: number): boolean {
  return Math.round(left * 100) === Math.round(right * 100);
}

export const Route = createFileRoute("/api/pay")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!request.headers.get("content-type")?.includes("application/json")) {
          return Response.json(
            { error: "Send payment details as JSON." },
            { status: 415, headers: noStore },
          );
        }

        let body: Record<string, unknown>;
        try {
          const parsed: unknown = await request.json();
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return Response.json(
              { error: "Payment details are invalid." },
              { status: 400, headers: noStore },
            );
          }
          body = parsed as Record<string, unknown>;
        } catch {
          return Response.json(
            { error: "Payment details are invalid." },
            { status: 400, headers: noStore },
          );
        }

        const phone = typeof body["phone"] === "string" ? normalizeMpesaPhone(body["phone"]) : null;
        const amount = toAmount(body["amount"]);
        const reference = typeof body["reference"] === "string" ? body["reference"].trim() : "";
        if (!phone)
          return Response.json(
            { error: "Enter a valid M-Pesa number (2547XXXXXXXX)." },
            { status: 400, headers: noStore },
          );
        if (amount === null)
          return Response.json(
            { error: "Amount must be greater than zero." },
            { status: 400, headers: noStore },
          );
        if (!/^SS-[A-Z0-9-]{4,40}$/i.test(reference))
          return Response.json(
            { error: "Order reference is invalid." },
            { status: 400, headers: noStore },
          );

        const secretKey = process.env.INTASEND_SECRET_KEY?.trim();
        if (!secretKey)
          return Response.json(
            { error: "Payments are not configured." },
            { status: 503, headers: noStore },
          );

        const { supabaseAdmin } = await import("../../integrations/supabase/client.server");
        const { data: order, error: orderError } = await supabaseAdmin
          .from("orders")
          .select("reference,phone,subtotal,payment_status,payment_invoice_id,payment_api_ref")
          .eq("reference", reference)
          .maybeSingle();
        if (orderError) {
          console.error("[IntaSend] Could not load the order.", orderError.message);
          return Response.json(
            { error: "The order could not be loaded." },
            { status: 500, headers: noStore },
          );
        }
        if (!order)
          return Response.json({ error: "Order not found." }, { status: 404, headers: noStore });
        if (!order.phone || normalizeMpesaPhone(order.phone) !== phone) {
          return Response.json(
            { error: "Use the M-Pesa number entered in the order details." },
            { status: 409, headers: noStore },
          );
        }
        if (!sameAmount(amount, Number(order.subtotal))) {
          return Response.json(
            { error: "The payment amount does not match the order total." },
            { status: 409, headers: noStore },
          );
        }
        if (order.payment_status === "paid") {
          return Response.json(
            { error: "This order has already been paid." },
            { status: 409, headers: noStore },
          );
        }
        if (
          order.payment_status === "processing" ||
          (order.payment_status === "pending" && order.payment_invoice_id)
        ) {
          return Response.json(
            { error: "A payment request is already in progress for this order." },
            { status: 409, headers: noStore },
          );
        }

        const claim = await supabaseAdmin
          .from("orders")
          .update({ payment_status: "processing", payment_invoice_id: null, payment_api_ref: null })
          .eq("reference", reference)
          .eq("payment_status", order.payment_status)
          .select("reference")
          .maybeSingle();
        if (claim.error) {
          console.error("[IntaSend] Could not claim the order for payment.", claim.error.message);
          return Response.json(
            { error: "The payment request could not be started." },
            { status: 500, headers: noStore },
          );
        }
        if (!claim.data)
          return Response.json(
            { error: "A payment request is already in progress for this order." },
            { status: 409, headers: noStore },
          );

        const apiRef = `${reference}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
        let providerResult: { response: Response; payload: unknown };
        try {
          const { requestIntaSend } = await import("../../lib/intasend.server");
          providerResult = await requestIntaSend(
            `${INTASEND_URL}/payment/mpesa-stk-push/`,
            {
              method: "POST",
              body: JSON.stringify({
                amount,
                phone_number: phone,
                api_ref: apiRef,
                is_test: false,
              }),
            },
            secretKey,
          );
        } catch (error) {
          console.error("[IntaSend] STK Push request failed.", error);
          return Response.json(
            {
              error:
                "We could not confirm whether IntaSend received the request. Do not retry yet; contact SweetSerenity to check the payment.",
            },
            { status: 502, headers: noStore },
          );
        }

        const invoice = readInvoicePayload(providerResult.payload);
        const invoiceId = invoice?.["invoice_id"];
        if (!providerResult.response.ok) {
          const providerError = readIntaSendError(providerResult.payload, secretKey);
          console.error(
            "[IntaSend] STK Push was rejected.",
            providerResult.response.status,
            providerError,
          );
          const { error: failureSaveError } = await supabaseAdmin
            .from("orders")
            .update({ payment_status: "failed" })
            .eq("reference", reference);
          if (failureSaveError) {
            console.error(
              "[IntaSend] Rejected payment state could not be saved.",
              failureSaveError.message,
            );
          }
          return Response.json(
            {
              error: `IntaSend rejected the M-Pesa payment (${providerResult.response.status}): ${providerError}`,
            },
            { status: 502, headers: noStore },
          );
        }
        if (!invoice || typeof invoiceId !== "string" || !invoiceId) {
          console.error("[IntaSend] STK Push response did not include an invoice ID.");
          return Response.json(
            {
              error:
                "IntaSend may have started the payment, but we could not track it. Do not retry yet; contact SweetSerenity.",
            },
            { status: 502, headers: noStore },
          );
        }

        const returnedApiRef = typeof invoice["api_ref"] === "string" ? invoice["api_ref"] : apiRef;
        const state = typeof invoice["state"] === "string" ? invoice["state"] : "PENDING";
        const initialStatus = normalizePaymentStatus(state);
        const { error: saveError } = await supabaseAdmin
          .from("orders")
          .update({
            payment_invoice_id: invoiceId,
            payment_api_ref: returnedApiRef,
            payment_status: initialStatus,
          })
          .eq("reference", reference);
        if (saveError) {
          console.error(
            "[IntaSend] Invoice could not be associated with the order.",
            saveError.message,
          );
          return Response.json(
            {
              error:
                "The payment started but its status could not be saved. Contact SweetSerenity before retrying.",
            },
            { status: 500, headers: noStore },
          );
        }

        let responseState = state;
        let responseApiRef = returnedApiRef;
        if (initialStatus !== "pending") {
          try {
            const { verifyAndSyncInvoice } = await import("../../lib/intasend.server");
            const verified = await verifyAndSyncInvoice(invoiceId);
            responseState = verified.state;
            responseApiRef = verified.api_ref ?? returnedApiRef;
          } catch (error) {
            console.error("[IntaSend] Initial payment state could not be verified.", error);
            return Response.json(
              { error: "The payment started, but we could not verify its result yet." },
              { status: 502, headers: noStore },
            );
          }
        }

        return Response.json(
          { invoice_id: invoiceId, state: responseState, api_ref: responseApiRef },
          { status: 201, headers: noStore },
        );
      },
      GET: async ({ request }) => {
        const invoiceId = new URL(request.url).searchParams.get("invoice_id")?.trim() ?? "";
        if (!invoiceId || invoiceId.length > 200) {
          return Response.json(
            { error: "A valid invoice_id is required." },
            { status: 400, headers: noStore },
          );
        }
        try {
          const { verifyAndSyncInvoice } = await import("../../lib/intasend.server");
          return Response.json(await verifyAndSyncInvoice(invoiceId), { headers: noStore });
        } catch (error) {
          if (error instanceof Error && "status" in error && typeof error.status === "number") {
            return Response.json(
              { error: error.message },
              { status: error.status, headers: noStore },
            );
          }
          console.error("[IntaSend] Payment status check failed.", error);
          return Response.json(
            { error: "We could not confirm the payment status." },
            { status: 502, headers: noStore },
          );
        }
      },
    },
  },
});
