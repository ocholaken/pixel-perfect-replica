import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid order details." }, 400);
  }
  const orderId =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>).order_id
      : null;
  if (
    typeof orderId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)
  ) {
    return jsonResponse({ error: "A valid order ID is required." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("[Paystack status] Required Edge Function secrets are not configured.");
    return jsonResponse({ error: "Payment status is not configured." }, 503);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: order, error } = await supabase
    .from("orders")
    .select("payment_status,paystack_reference,payment_failure_reason")
    .eq("id", orderId)
    .maybeSingle();
  if (error) {
    console.error("[Paystack status] Could not load the order.", error.message);
    return jsonResponse({ error: "Payment status could not be checked." }, 500);
  }
  if (!order) return jsonResponse({ error: "Order not found." }, 404);

  const status =
    order.payment_status === "paid" || order.payment_status === "failed"
      ? order.payment_status
      : "pending";
  if (status !== "failed") {
    return jsonResponse({ status, started: Boolean(order.paystack_reference) });
  }

  const reason =
    typeof order.payment_failure_reason === "string"
      ? order.payment_failure_reason.toLowerCase()
      : "";
  const failure = /insufficient|not enough funds|low balance/.test(reason)
    ? "insufficient_funds"
    : /cancel|abandon|declin/.test(reason)
      ? "cancelled"
      : "other";
  return jsonResponse({ status, started: true, failure });
});
