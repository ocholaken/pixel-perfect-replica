import { createFileRoute } from "@tanstack/react-router";
import { readInvoicePayload } from "../../../lib/intasend";

export const Route = createFileRoute("/api/pay/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const noStore = { "Cache-Control": "no-store" };
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json(
            { error: "Invalid webhook payload." },
            { status: 400, headers: noStore },
          );
        }

        const payload = readInvoicePayload(body);
        const invoiceId = payload?.["invoice_id"];
        if (typeof invoiceId !== "string" || !invoiceId || invoiceId.length > 200) {
          return Response.json(
            { error: "Webhook invoice_id is missing." },
            { status: 400, headers: noStore },
          );
        }

        try {
          const { verifyAndSyncInvoice } = await import("../../../lib/intasend.server");
          const result = await verifyAndSyncInvoice(invoiceId);
          return Response.json({ received: true, state: result.state }, { headers: noStore });
        } catch (error) {
          if (error instanceof Error && "status" in error && typeof error.status === "number") {
            return Response.json(
              { error: error.message },
              { status: error.status, headers: noStore },
            );
          }
          console.error("[IntaSend] Webhook payment verification failed.", error);
          return Response.json(
            { error: "Payment could not be verified." },
            { status: 502, headers: noStore },
          );
        }
      },
    },
  },
});
