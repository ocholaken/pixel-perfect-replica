import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

const KENYAN_MPESA_PHONE_PATTERN = /^(?:\+?254|0)[17]\d{8}$/;

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

function normalizeMpesaPhone(value: string): string | null {
  const phone = value.replace(/[\s()-]/g, "");
  if (!KENYAN_MPESA_PHONE_PATTERN.test(phone)) return null;
  const international = phone.startsWith("+") ? phone.slice(1) : phone;
  return international.startsWith("0") ? `254${international.slice(1)}` : international;
}

function maskPhone(value: unknown): string {
  if (typeof value !== "string") return `type=${typeof value}`;
  const digits = value.replace(/\D/g, "");
  const prefix = value.startsWith("+") ? "+" : "";
  const masked =
    digits.length <= 4
      ? "*".repeat(digits.length)
      : `${digits.slice(0, 4)}${"*".repeat(Math.max(0, digits.length - 6))}${digits.slice(-2)}`;
  return `${prefix}${masked} (digits=${digits.length})`;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ error: "Payment details are invalid." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Payment details are invalid." }, 400);
  }

  const orderId = typeof body.order_id === "string" ? body.order_id : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
    return jsonResponse({ error: "A valid order ID is required." }, 400);
  }

  const requestedPhone = typeof body.phone === "string" ? normalizeMpesaPhone(body.phone) : null;
  console.info("[Paystack] Charge phone validation.", {
    received: maskPhone(body.phone),
    normalized: requestedPhone ? maskPhone(requestedPhone) : "invalid",
    pattern: KENYAN_MPESA_PHONE_PATTERN.source,
  });
  if (!requestedPhone) {
    return jsonResponse({ error: "Invalid phone number format." }, 400);
  }
  const requestedEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requestedEmail)) {
    return jsonResponse({ error: "A valid email address is required." }, 400);
  }
  const requestedAmountKes = typeof body.amount === "number" ? body.amount : Number.NaN;
  const requestedAmountKobo = Math.round(requestedAmountKes * 100);
  if (!Number.isSafeInteger(requestedAmountKobo) || requestedAmountKobo <= 0) {
    return jsonResponse({ error: "A valid amount in KES is required." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!supabaseUrl || !serviceRoleKey || !secretKey?.startsWith("sk_live_")) {
    console.error("[Paystack] Required Edge Function secrets are not configured.");
    return jsonResponse({ error: "Payments are not configured." }, 503);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("id,customer_name,phone,email,total_kes,status,payment_status,paystack_reference")
    .eq("id", orderId)
    .maybeSingle();

  if (orderError) {
    console.error("[Paystack] Could not load the order.", orderError.message);
    return jsonResponse({ error: "The order could not be loaded." }, 500);
  }
  if (!order) return jsonResponse({ error: "Order not found." }, 404);
  if (order.status !== "pending" || order.payment_status !== "pending") {
    return jsonResponse({ error: "This order is not awaiting payment." }, 409);
  }
  if (order.paystack_reference) {
    return jsonResponse({ error: "A payment request is already in progress for this order." }, 409);
  }

  const phone = typeof order.phone === "string" ? normalizeMpesaPhone(order.phone) : null;
  const email = typeof order.email === "string" ? order.email.trim().toLowerCase() : "";
  const amountKes = Number(order.total_kes);
  const amountKobo = Math.round(amountKes * 100);
  if (
    !phone ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !Number.isSafeInteger(amountKobo) ||
    amountKobo <= 0
  ) {
    return jsonResponse({ error: "The saved order details are invalid." }, 400);
  }
  if (requestedPhone !== phone || requestedEmail !== email || requestedAmountKobo !== amountKobo) {
    return jsonResponse({ error: "Payment details do not match the saved order." }, 400);
  }

  const reference = `SS-${order.id.replaceAll("-", "").toUpperCase()}`;
  const paystackPhone = `+${phone}`;
  const { data: claimedOrder, error: claimError } = await supabase
    .from("orders")
    .update({ paystack_reference: reference })
    .eq("id", order.id)
    .eq("status", "pending")
    .eq("payment_status", "pending")
    .is("paystack_reference", null)
    .select("id")
    .maybeSingle();
  if (claimError) {
    console.error("[Paystack] Could not claim the order.", claimError.message);
    return jsonResponse({ error: "The payment request could not be started." }, 500);
  }
  if (!claimedOrder) {
    return jsonResponse({ error: "A payment request is already in progress for this order." }, 409);
  }

  let providerResponse: Response;
  try {
    console.info("[Paystack] Sending mobile money phone.", {
      format: maskPhone(paystackPhone),
    });
    providerResponse = await fetch("https://api.paystack.co/charge", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        amount: String(amountKobo),
        currency: "KES",
        reference,
        mobile_money: { phone: paystackPhone, provider: "mpesa" },
        metadata: { order_id: order.id },
      }),
    });
  } catch (error) {
    console.error("[Paystack] Charge request could not be confirmed.", error);
    return jsonResponse(
      {
        error:
          "We could not confirm whether payment started. Please contact SweetSerenity before retrying.",
      },
      502,
    );
  }

  let payload: unknown;
  try {
    payload = await providerResponse.json();
  } catch {
    console.error("[Paystack] Charge request returned an invalid response.");
    return jsonResponse(
      {
        error:
          "We could not confirm whether payment started. Please contact SweetSerenity before retrying.",
      },
      502,
    );
  }

  const providerPayload =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : null;
  const providerMessage =
    providerPayload && typeof providerPayload.message === "string" ? providerPayload.message : null;
  if (!providerResponse.ok || providerPayload?.status !== true) {
    if (providerResponse.status >= 400 && providerResponse.status < 500) {
      const { error: rejectionSaveError } = await supabase
        .from("orders")
        .update({
          status: "failed",
          payment_status: "failed",
          payment_failure_reason: providerMessage?.slice(0, 200) ?? null,
        })
        .eq("id", order.id)
        .eq("paystack_reference", reference);
      if (rejectionSaveError) {
        console.error(
          "[Paystack] Rejected payment state could not be saved.",
          rejectionSaveError.message,
        );
        return jsonResponse({ error: "The rejected payment status could not be saved." }, 500);
      }
    }
    console.error("[Paystack] Charge request was rejected.", providerResponse.status);
    return jsonResponse(
      {
        error: providerMessage
          ? `Paystack rejected the charge: ${providerMessage}`
          : "Paystack could not start this payment. Please try again.",
      },
      502,
    );
  }
  if (!providerPayload) {
    console.error("[Paystack] Charge request returned an invalid response.");
    return jsonResponse(
      {
        error:
          "We could not confirm whether payment started. Please contact SweetSerenity before retrying.",
      },
      502,
    );
  }

  const data = providerPayload.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    console.error("[Paystack] Charge response was incomplete.");
    return jsonResponse(
      {
        error:
          "We could not confirm whether payment started. Please contact SweetSerenity before retrying.",
      },
      502,
    );
  }

  const transaction = data as Record<string, unknown>;
  if (transaction.reference !== reference || typeof transaction.status !== "string") {
    console.error("[Paystack] Charge reference did not match the saved order.");
    return jsonResponse(
      {
        error:
          "We could not confirm whether payment started. Please contact SweetSerenity before retrying.",
      },
      502,
    );
  }

  return jsonResponse({ reference, status: transaction.status }, 201);
});
