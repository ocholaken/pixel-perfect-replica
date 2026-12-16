import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-paystack-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function createSignature(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return toHex(new Uint8Array(signature));
}

function signaturesMatch(expected: string, actual: string): boolean {
  if (expected.length !== actual.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ actual.charCodeAt(index);
  }
  return difference === 0;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secretKey?.startsWith("sk_live_") || !supabaseUrl || !serviceRoleKey) {
    console.error("[Paystack webhook] Required Edge Function secrets are not configured.");
    return jsonResponse({ error: "Webhook is not configured." }, 503);
  }

  const rawBody = await request.text();
  const receivedSignature = request.headers.get("x-paystack-signature") ?? "";
  let expectedSignature: string;
  try {
    expectedSignature = await createSignature(rawBody, secretKey);
  } catch (error) {
    console.error("[Paystack webhook] Signature verification failed.", error);
    return jsonResponse({ error: "Webhook signature could not be verified." }, 500);
  }
  if (!signaturesMatch(expectedSignature, receivedSignature)) {
    return jsonResponse({ error: "Invalid webhook signature." }, 401);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Invalid webhook payload." }, 400);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse({ error: "Invalid webhook payload." }, 400);
  }

  const event = payload as Record<string, unknown>;
  if (event.event !== "charge.success" && event.event !== "charge.failed") {
    return jsonResponse({ received: true, ignored: true });
  }

  const data = event.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return jsonResponse({ error: "Transaction details are missing." }, 400);
  }
  const transaction = data as Record<string, unknown>;
  const reference = typeof transaction.reference === "string" ? transaction.reference : "";
  const amount = transaction.amount;
  const currency = transaction.currency;
  const metadata = transaction.metadata;
  const orderId =
    metadata && typeof metadata === "object" && !Array.isArray(metadata)
      ? (metadata as Record<string, unknown>).order_id
      : null;

  if (
    !reference ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    currency !== "KES" ||
    typeof orderId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)
  ) {
    return jsonResponse({ error: "Transaction details are invalid." }, 400);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("id,total_kes,paystack_reference,payment_status")
    .eq("id", orderId)
    .maybeSingle();

  if (orderError) {
    console.error("[Paystack webhook] Could not load the order.", orderError.message);
    return jsonResponse({ error: "The order could not be loaded." }, 500);
  }
  if (!order) return jsonResponse({ error: "Order not found." }, 404);
  if (order.paystack_reference !== reference) {
    return jsonResponse({ error: "Transaction reference does not match the order." }, 409);
  }
  if (order.payment_status === "paid") return jsonResponse({ received: true, duplicate: true });
  if (Math.round(Number(order.total_kes) * 100) !== amount) {
    return jsonResponse({ error: "Transaction amount does not match the order." }, 409);
  }

  const paid = event.event === "charge.success";
  const failureReason =
    typeof transaction.gateway_response === "string"
      ? transaction.gateway_response
      : typeof transaction.message === "string"
        ? transaction.message
        : null;
  const update = {
    status: paid ? "paid" : "failed",
    payment_status: paid ? "paid" : "failed",
    payment_failure_reason: paid ? null : (failureReason?.slice(0, 200) ?? null),
    paystack_reference: reference,
    channel: typeof transaction.channel === "string" ? transaction.channel : null,
    amount,
    paid_at: paid ? new Date().toISOString() : null,
  };
  const { error: updateError } = await supabase
    .from("orders")
    .update(update)
    .eq("id", order.id)
    .eq("paystack_reference", reference)
    .neq("payment_status", "paid");

  if (updateError) {
    console.error("[Paystack webhook] Could not save the verified payment.", updateError.message);
    return jsonResponse({ error: "Payment status could not be saved." }, 500);
  }

  return jsonResponse({ received: true });
});
