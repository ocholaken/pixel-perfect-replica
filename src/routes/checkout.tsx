import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Clock3 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "../context/AuthContext";
import { formatCartItemName, supportsTopperName, useCart } from "../lib/store";
import { calculateKgPrice, kgPriceBreakdown } from "../lib/cake-weights";
import { normalizeMpesaPhone } from "../lib/payment";
import { getSupabaseFunctionErrorMessage } from "../lib/supabase-function-error";
import {
  getPaymentMessageForError,
  getPaymentMessageForFailure,
  paymentMessages,
  type PaymentMessageKey,
} from "../lib/payment-messages";
import { supabase } from "../lib/supabase";
import { sendOrderNotifications } from "../lib/orderNotifications.functions";
import { CustomerAccessGate } from "../components/CustomerAccessGate";

export const Route = createFileRoute("/checkout")({ component: Checkout });

const paystackPublicKey = import.meta.env["VITE_PAYSTACK_PUBLIC_KEY"];

type PaymentCheckResult =
  | { status: "paid" }
  | { status: "failed"; failure?: string }
  | { status: "not_started" | "timeout" };

function PaymentNotice({ message }: { message: PaymentMessageKey }) {
  const Icon =
    message === "success"
      ? CheckCircle2
      : message === "requestSent" || message === "timeout"
        ? Clock3
        : AlertCircle;
  const isStatus = message === "success" || message === "requestSent";

  return (
    <div
      className="notice flex items-center gap-2"
      role={isStatus ? "status" : "alert"}
      aria-live={isStatus ? "polite" : "assertive"}
    >
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span>{paymentMessages[message]}</span>
    </div>
  );
}

function Checkout() {
  const { cart, total, setTopperName, clear } = useCart();
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const sendOrderNotificationsFn = useServerFn(sendOrderNotifications);
  const [loading, setLoading] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState<PaymentMessageKey | null>(null);
  const [phone, setPhone] = useState("");
  const [fulfilment, setFulfilment] = useState("Delivery");
  const [deliveryLocation, setDeliveryLocation] = useState("");
  const [paymentState, setPaymentState] = useState<
    "processing" | "sent" | "uncertain" | "success" | "failed" | null
  >(null);
  const [pendingOrderId, setPendingOrderId] = useState("");
  const [pendingReference, setPendingReference] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  useEffect(() => {
    if (!user) return;
    setCustomerName(profile?.full_name || String(user.user_metadata?.full_name ?? ""));
    setCustomerEmail(user.email ?? "");
    setPhone(profile?.phone ?? "");
  }, [profile?.full_name, profile?.phone, user, user?.email, user?.id, user?.user_metadata]);

  useEffect(() => {
    try {
      const pending = JSON.parse(
        sessionStorage.getItem("sweet-serenity-pending-payment") || "null",
      ) as { orderId?: unknown; reference?: unknown } | null;
      if (typeof pending?.orderId === "string" && typeof pending.reference === "string") {
        setPendingOrderId(pending.orderId);
        setPendingReference(pending.reference);
      }
    } catch (storageError) {
      console.warn("[Checkout] Saved payment status could not be restored.", storageError);
    }
  }, []);

  const waitForPayment = async (orderId: string): Promise<PaymentCheckResult> => {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 2500));
      const { data, error: statusError } = await supabase.functions.invoke("paystack-status", {
        body: { order_id: orderId },
      });
      if (statusError) {
        throw new Error(
          `Payment status could not be checked: ${await getSupabaseFunctionErrorMessage(
            statusError,
            "The payment status service returned an error.",
          )}`,
        );
      }
      if (data?.status === "paid") return { status: "paid" };
      if (data?.status === "failed") {
        return {
          status: "failed",
          failure: typeof data.failure === "string" ? data.failure : undefined,
        };
      }
      if (data?.status === "pending" && data.started === false) {
        return { status: "not_started" };
      }
    }
    return { status: "timeout" };
  };

  const clearPendingPayment = () => {
    setPendingOrderId("");
    setPendingReference("");
    try {
      sessionStorage.removeItem("sweet-serenity-pending-payment");
      sessionStorage.removeItem("sweet-serenity-pending-order");
    } catch (storageError) {
      console.warn("[Checkout] Pending payment details could not be cleared.", storageError);
    }
  };

  const failPayment = (message: PaymentMessageKey) => {
    setPaymentState("failed");
    setPaymentNotice(message);
    clearPendingPayment();
  };

  const finishPaidOrder = async (
    orderId: string,
    reference: string,
    name: string,
    orderEmail: string,
    phone: string,
    orderDate: string,
    deliveryType: string,
    location: string,
  ) => {
    const firstItem = cart[0];
    let notificationFailed = false;
    try {
      sessionStorage.setItem(`sweet-serenity-notifications-sent-${orderId}`, "true");
    } catch (storageError) {
      console.warn("[Checkout] Notification status could not be saved.", storageError);
    }
    if (firstItem) {
      try {
        const notifications = await sendOrderNotificationsFn({
          data: {
            orderId: reference,
            customerName: name,
            customerEmail: orderEmail,
            customerPhone: phone,
            cakeSlug: firstItem.slug,
            cakeName: cart
              .map(
                (item) =>
                  `${formatCartItemName(item)}, ${item.size}, KSh ${item.price.toLocaleString("en-KE")}`,
              )
              .join("; "),
            flavour: firstItem.flavour,
            size: firstItem.size,
            items: cart.map((item) => ({
              name: formatCartItemName(item),
              size: item.size,
              price: item.price,
              quantity: item.quantity,
            })),
            dateNeeded: orderDate,
            deliveryType,
            location: location || "Not specified",
            total,
          },
        });
        notificationFailed = Object.values(notifications).some((sent) => !sent);
      } catch (notificationError) {
        console.error(
          "[Checkout] Payment succeeded, but order notifications could not run.",
          notificationError,
        );
        notificationFailed = true;
      }
    }

    try {
      sessionStorage.setItem(
        "sweet-serenity-last-order",
        JSON.stringify({ orderId, reference, name, payment: "mpesa", total }),
      );
      sessionStorage.removeItem("sweet-serenity-pending-payment");
      sessionStorage.removeItem("sweet-serenity-pending-order");
    } catch (storageError) {
      console.warn(
        "[Checkout] Payment succeeded but browser order details could not be saved.",
        storageError,
      );
    }
    clear();
    setPaymentState("success");
    if (notificationFailed) {
      console.warn("[Checkout] Payment succeeded, but one or more order notifications failed.");
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) {
      void navigate({ to: "/login", state: { from: { pathname: "/checkout" } } });
      return;
    }
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim() || "Sweet Serenity Customer";
    const mpesaPhone = normalizeMpesaPhone(phone);
    const email = String(data.get("email") || "").trim();
    const orderDate = String(data.get("date") || "");
    const orderEmail = (user?.email || email).trim().toLowerCase();
    if (!mpesaPhone) {
      failPayment("invalidPhone");
      return;
    }
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(orderEmail) ||
      !orderDate ||
      !Number.isFinite(total) ||
      total <= 0
    ) {
      failPayment("systemError");
      return;
    }
    if (!paystackPublicKey?.startsWith("pk_live_")) {
      console.error("[Checkout] Live Paystack public key is not configured.");
      failPayment("systemError");
      return;
    }
    setLoading(true);
    setPaymentNotice(null);
    setPaymentState("processing");
    clearPendingPayment();

    const orderId = crypto.randomUUID();
    const reference = `SS-${orderId.toUpperCase()}`;
    const orderItems = cart.map((item) => ({
      slug: item.slug,
      name: formatCartItemName(item),
      topper_name: item.topperName?.trim() || null,
      size: item.size,
      weight_kg: item.weightKg ?? null,
      base_price: item.basePrice ?? item.price,
      flavour: item.flavour,
      quantity: item.quantity,
      price: item.price,
    }));
    const cakeName = cart.map(formatCartItemName).join(", ");
    let paymentRequestMayHaveReachedPaystack = false;
    let paymentRequestAccepted = false;
    try {
      const { error: orderError } = await supabase.from("orders").insert({
        id: orderId,
        reference,
        user_id: user.id,
        customer_name: name,
        email: orderEmail,
        total_kes: total,
        user_email: orderEmail,
        user_name: name,
        phone: mpesaPhone,
        cake_name: cakeName || "Cake Order",
        items: orderItems,
        subtotal: total,
        total_price: total,
        payment_method: "mpesa",
        payment_status: "pending",
        fulfilment: String(data.get("fulfilment") || "Delivery"),
        delivery_location: String(data.get("location") || "").trim(),
        order_date: orderDate,
        pickup_time: String(data.get("pickup_time") || "") || null,
        instructions: String(data.get("instructions") || "").trim(),
        status: "pending",
      });
      if (orderError) throw orderError;

      setPendingOrderId(orderId);
      setPendingReference(reference);
      try {
        sessionStorage.setItem(
          "sweet-serenity-pending-payment",
          JSON.stringify({ orderId, reference }),
        );
        sessionStorage.setItem(
          "sweet-serenity-pending-order",
          JSON.stringify({
            name,
            email: orderEmail,
            phone,
            date: orderDate,
            deliveryType: String(data.get("fulfilment") || "Delivery"),
            location: String(data.get("location") || "").trim(),
          }),
        );
      } catch (storageError) {
        console.warn(
          "[Checkout] Payment details could not be saved in this browser.",
          storageError,
        );
      }

      paymentRequestMayHaveReachedPaystack = true;
      const { data: payment, error: chargeError } = await supabase.functions.invoke(
        "paystack-charge",
        {
          body: {
            order_id: orderId,
            phone: mpesaPhone,
            email: orderEmail,
            amount: total,
          },
        },
      );
      if (chargeError) {
        throw new Error(
          `Paystack could not start the payment: ${await getSupabaseFunctionErrorMessage(
            chargeError,
            "The payment service returned an error.",
          )}`,
        );
      }
      if (!payment || typeof payment.reference !== "string" || typeof payment.status !== "string") {
        throw new Error("Paystack returned an invalid payment response.");
      }

      paymentRequestMayHaveReachedPaystack = false;
      paymentRequestAccepted = true;
      setPaymentState("sent");
      setPaymentNotice("requestSent");

      const status = await waitForPayment(orderId);
      if (status.status === "paid") {
        await finishPaidOrder(
          orderId,
          reference,
          name,
          orderEmail,
          phone,
          orderDate,
          String(data.get("fulfilment") || "Delivery"),
          String(data.get("location") || "").trim(),
        );
      } else if (status.status === "failed") {
        failPayment(getPaymentMessageForFailure(status.failure));
      } else if (status.status === "not_started") {
        failPayment("systemError");
      } else if (status.status === "timeout") {
        failPayment("timeout");
      } else {
        setPaymentState("sent");
      }
    } catch (paymentError) {
      console.error("[Checkout] Payment could not be completed.", paymentError);
      const notice = getPaymentMessageForError(paymentError);
      setPaymentNotice(notice);
      const definitiveFailure = notice !== "systemError";
      if (paymentRequestAccepted || (paymentRequestMayHaveReachedPaystack && !definitiveFailure)) {
        setPaymentState("uncertain");
      } else {
        failPayment(notice);
      }
    } finally {
      setLoading(false);
    }
  };

  const checkPendingPayment = async () => {
    if (!pendingOrderId || loading) return;
    setLoading(true);
    setPaymentNotice("requestSent");
    try {
      const status = await waitForPayment(pendingOrderId);
      if (status.status === "paid") {
        const storedOrder = JSON.parse(
          sessionStorage.getItem("sweet-serenity-pending-order") || "null",
        ) as {
          name?: string;
          email?: string;
          phone?: string;
          date?: string;
          deliveryType?: string;
          location?: string;
        } | null;
        await finishPaidOrder(
          pendingOrderId,
          pendingReference,
          storedOrder?.name ?? "Sweet Serenity Customer",
          storedOrder?.email ?? "",
          storedOrder?.phone ?? "",
          storedOrder?.date ?? "",
          storedOrder?.deliveryType ?? "Delivery",
          storedOrder?.location ?? "",
        );
      } else if (status.status === "failed") {
        failPayment(getPaymentMessageForFailure(status.failure));
      } else if (status.status === "not_started") {
        failPayment("systemError");
      } else if (status.status === "timeout") {
        failPayment("timeout");
      }
    } catch (paymentError) {
      console.error("[Checkout] Payment status could not be checked.", paymentError);
      setPaymentNotice("systemError");
    } finally {
      setLoading(false);
    }
  };

  if (paymentState === "success")
    return (
      <section className="section empty">
        <CheckCircle2 className="mx-auto text-[#C6A15B]" size={28} aria-hidden="true" />
        <h1 className="page-title">Payment successful</h1>
        <p>{paymentMessages.success}</p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() =>
            void navigate({
              to: "/confirmation",
              search: { reference: pendingReference, order_id: pendingOrderId },
            })
          }
        >
          View order confirmation
        </button>
      </section>
    );

  if (authLoading)
    return (
      <section className="grid min-h-[50vh] place-items-center bg-[#FFF8F0] px-4 text-[#756858]">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#C9A86A] border-t-transparent" />
          <p className="mt-4 text-sm">Preparing your secure checkout...</p>
        </div>
      </section>
    );

  if (!cart.length)
    return (
      <section className="section empty">
        <h1 className="page-title">Nothing to check out</h1>
      </section>
    );

  if (!user)
    return (
      <CustomerAccessGate
        title="Your celebration is just one step away"
        description="Sign in to your SweetSerenity account or create one for free. Your selected cakes stay safely in your cart, and you’ll return here to complete checkout."
        returnTo="/checkout"
        backTo="/cart"
        backLabel="Review your cart"
      />
    );

  return (
    <section className="section">
      <h1 className="page-title">Checkout</h1>
      <div className="checkout-layout">
        <form className="account-card" noValidate onSubmit={submit}>
          <h2>Delivery details</h2>
          <div className="form-grid">
            <label className="full">
              Full name
              <input
                required
                name="name"
                className="form-control"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
              />
            </label>
            <label>
              Phone number
              <input
                required
                name="phone"
                type="tel"
                pattern="^(0[17][0-9]{8}|\+?254[17][0-9]{8})$"
                placeholder="0712 345 678"
                className="form-control"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  if (paymentState === "failed") {
                    setPaymentState(null);
                    setPaymentNotice(null);
                    clearPendingPayment();
                  }
                }}
              />
            </label>
            <label>
              Email address
              <input
                required
                name="email"
                type="email"
                className="form-control"
                value={customerEmail}
                readOnly
              />
            </label>
            <label>
              Fulfilment
              <select
                className="form-control"
                name="fulfilment"
                value={fulfilment}
                onChange={(event) => {
                  setFulfilment(event.target.value);
                  if (event.target.value !== "Delivery") setDeliveryLocation("");
                }}
              >
                <option>Delivery</option>
                <option>Collection</option>
              </select>
            </label>
            <label>
              Delivery location
              <input
                name="location"
                className="form-control disabled:cursor-not-allowed disabled:bg-[#f5f2ec] disabled:text-[#a39a8b]"
                value={deliveryLocation}
                onChange={(event) => setDeliveryLocation(event.target.value)}
                placeholder={fulfilment === "Delivery" ? "Enter the delivery address or area" : ""}
                disabled={fulfilment !== "Delivery"}
              />
              {fulfilment === "Delivery" && (
                <span className="mt-2 block rounded-xl border border-[#e8d5b5] bg-[#fefaf3] px-3 py-2.5 text-xs leading-5 text-[#756858]">
                  <strong className="block text-[#80601F]">Delivery fee notice</strong>
                  Transport charges depend on your delivery location and travel distance (km).
                  Our team will confirm the fee before finalising your order.
                </span>
              )}
              {fulfilment === "Collection" && (
                <span className="mt-1 block text-xs text-[#756858]">
                  A location is not needed for collection.
                </span>
              )}
            </label>
            <label className="full">
              Preferred date
              <input required name="date" type="date" className="form-control" />
            </label>
            <label className="full">
              Preferred collection time
              <input name="pickup_time" type="time" />
            </label>
            {cart
              .filter((item) => supportsTopperName(item.slug))
              .map((item) => (
                <label className="full" key={item.key}>
                  Name for Topper (Optional) - {item.name}
                  <input
                    className="form-control"
                    value={item.topperName ?? ""}
                    onChange={(event) => setTopperName(item.key, event.target.value)}
                    placeholder="e.g. Tra, Ameso"
                  />
                </label>
              ))}
            <label className="full">
              Instructions
              <textarea name="instructions" rows={3} className="form-control" />
            </label>
          </div>
          <h2>Payment</h2>
          <p>Pay with M-PESA via Paystack. Your phone will prompt you to enter your PIN.</p>
          <label className="full">
            Amount (KES)
            <input
              aria-label="Amount in Kenyan shillings"
              className="form-control"
              readOnly
              value={total.toLocaleString("en-KE")}
            />
          </label>
          {paymentNotice && <PaymentNotice message={paymentNotice} />}
          {(paymentState === "sent" ||
            paymentState === "uncertain" ||
            (Boolean(pendingOrderId) && paymentState === null)) &&
            !loading && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void checkPendingPayment()}
              >
                Check payment status
              </button>
            )}
          <button
            disabled={
              loading ||
              paymentState === "processing" ||
              paymentState === "sent" ||
              paymentState === "uncertain" ||
              paymentState === "success" ||
              (Boolean(pendingOrderId) && paymentState === null)
            }
            className="btn btn-primary"
            style={{ width: "100%", marginTop: 20 }}
          >
            {loading ||
            paymentState === "processing" ||
            paymentState === "sent" ||
            paymentState === "uncertain"
              ? "Waiting for M-PESA confirmation..."
              : paymentState === "failed"
                ? "Try Again"
                : "Pay with M-PESA"}
          </button>
        </form>
        <aside className="summary">
          <h2>Your order</h2>
          {cart.map((item) => (
            <div className="summary-line" key={item.key}>
              <div>
                <span>
                  {item.quantity} × {formatCartItemName(item)} - {item.size}
                </span>
                {item.weightKg !== undefined && (
                  <p className="text-xs text-[#756858]">
                    {item.price ===
                    calculateKgPrice(item.basePrice ?? item.price / item.weightKg, item.weightKg)
                      ? kgPriceBreakdown(
                          item.basePrice ?? item.price / item.weightKg,
                          item.weightKg,
                        )
                      : `Size price KSh ${item.price.toLocaleString("en-KE")}`}{" "}
                    × {item.quantity} = KSh {(item.price * item.quantity).toLocaleString("en-KE")}
                  </p>
                )}
              </div>
              <span>KES {(item.price * item.quantity).toLocaleString()}</span>
            </div>
          ))}
          <hr />
          <div className="summary-line">
            <strong>Total</strong>
            <strong>KES {total.toLocaleString()}</strong>
          </div>
        </aside>
      </div>
    </section>
  );
}
