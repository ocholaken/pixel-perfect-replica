import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "../context/AuthContext";
import { formatCartItemName, supportsTopperName, useCart } from "../lib/store";
import { calculateKgPrice, kgPriceBreakdown } from "../lib/cake-weights";
import { supabase } from "../lib/supabase";
import { sendOrderNotifications } from "../lib/orderNotifications.functions";
import { normalizeMpesaPhone, normalizePaymentStatus } from "../lib/intasend";

export const Route = createFileRoute("/checkout")({ component: Checkout });

function Checkout() {
  const { cart, total, setTopperName } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const sendOrderNotificationsFn = useServerFn(sendOrderNotifications);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentState, setPaymentState] = useState<"pending" | "success" | "failed" | null>(null);
  const [invoiceId, setInvoiceId] = useState("");
  const [pendingReference, setPendingReference] = useState("");

  useEffect(() => {
    try {
      const pending = JSON.parse(
        sessionStorage.getItem("sweet-serenity-pending-payment") || "null",
      ) as { invoiceId?: unknown; reference?: unknown } | null;
      if (typeof pending?.invoiceId === "string" && typeof pending.reference === "string") {
        setInvoiceId(pending.invoiceId);
        setPendingReference(pending.reference);
        setPaymentState("pending");
      }
    } catch (storageError) {
      console.warn("[Checkout] Saved payment status could not be restored.", storageError);
    }
  }, []);

  const waitForPayment = async (invoice: string) => {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 2500));
      const response = await fetch(`/api/pay?invoice_id=${encodeURIComponent(invoice)}`, {
        cache: "no-store",
      });
      const result = (await response.json()) as { state?: unknown; error?: unknown };
      if (!response.ok) {
        throw new Error(
          typeof result.error === "string" ? result.error : "Payment status could not be checked.",
        );
      }

      const status = normalizePaymentStatus(result.state);
      if (status !== "pending") return status;
    }
    return "pending";
  };

  const finishPaidOrder = async (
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
        JSON.stringify({ reference, name, payment: "mpesa", total }),
      );
      sessionStorage.removeItem("sweet-serenity-pending-payment");
      sessionStorage.removeItem("sweet-serenity-pending-order");
    } catch (storageError) {
      console.warn(
        "[Checkout] Payment succeeded but browser order details could not be saved.",
        storageError,
      );
    }
    setPaymentState("success");
    toast.success("M-Pesa payment confirmed.");
    if (notificationFailed) {
      toast.warning("Payment was received, but one or more order confirmations could not be sent.");
    }
    window.setTimeout(() => {
      void navigate({ to: "/confirmation", search: { reference } });
    }, 900);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim() || "Sweet Serenity Customer";
    const phone = String(data.get("phone") || "").trim();
    const mpesaPhone = normalizeMpesaPhone(phone);
    const email = String(data.get("email") || "").trim();
    const orderDate = String(data.get("date") || "");
    if (!mpesaPhone || !email || !orderDate || !Number.isFinite(total) || total <= 0) {
      setError("Enter a valid M-Pesa number, email, delivery date, and order amount.");
      return;
    }
    setLoading(true);
    setError("");
    setPaymentState(null);

    const reference = `SS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const orderEmail = (user?.email || email).trim().toLowerCase();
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
    try {
      const { error: orderError } = await supabase.from("orders").insert({
        reference,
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

      const paymentResponse = await fetch("/api/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: mpesaPhone, amount: total, reference }),
      });
      const payment = (await paymentResponse.json()) as {
        invoice_id?: unknown;
        state?: unknown;
        error?: unknown;
      };
      if (!paymentResponse.ok || typeof payment.invoice_id !== "string") {
        throw new Error(
          typeof payment.error === "string"
            ? payment.error
            : "We could not start your M-Pesa payment. Please try again.",
        );
      }

      setInvoiceId(payment.invoice_id);
      setPendingReference(reference);
      try {
        sessionStorage.setItem(
          "sweet-serenity-pending-payment",
          JSON.stringify({ invoiceId: payment.invoice_id, reference }),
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
      const initialStatus = normalizePaymentStatus(payment.state);
      if (initialStatus === "paid") {
        await finishPaidOrder(
          reference,
          name,
          orderEmail,
          phone,
          orderDate,
          String(data.get("fulfilment") || "Delivery"),
          String(data.get("location") || "").trim(),
        );
      } else if (initialStatus === "failed") {
        setPaymentState("failed");
        setError("M-Pesa did not complete the payment. Please try again.");
      } else {
        setPaymentState("pending");
        const finalStatus = await waitForPayment(payment.invoice_id);
        if (finalStatus === "paid") {
          await finishPaidOrder(
            reference,
            name,
            orderEmail,
            phone,
            orderDate,
            String(data.get("fulfilment") || "Delivery"),
            String(data.get("location") || "").trim(),
          );
        } else if (finalStatus === "failed") {
          setPaymentState("failed");
          setError("M-Pesa did not complete the payment. Please try again.");
        }
      }
    } catch (paymentError) {
      console.error("[Checkout] Payment could not be completed.", paymentError);
      setError(
        paymentError instanceof Error
          ? paymentError.message
          : "We could not process your payment. Please try again.",
      );
      setPaymentState("failed");
    } finally {
      setLoading(false);
    }
  };

  const checkPendingPayment = async () => {
    if (!invoiceId || loading) return;
    setLoading(true);
    setError("");
    try {
      const status = await waitForPayment(invoiceId);
      if (status === "paid") {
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
          pendingReference,
          storedOrder?.name ?? "Sweet Serenity Customer",
          storedOrder?.email ?? "",
          storedOrder?.phone ?? "",
          storedOrder?.date ?? "",
          storedOrder?.deliveryType ?? "Delivery",
          storedOrder?.location ?? "",
        );
      } else if (status === "failed") {
        setPaymentState("failed");
        setError("M-Pesa did not complete the payment. Please try again.");
      }
    } catch (paymentError) {
      setError(
        paymentError instanceof Error
          ? paymentError.message
          : "We could not confirm the payment status.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (!cart.length)
    return (
      <section className="section empty">
        <h1 className="page-title">Nothing to check out</h1>
      </section>
    );

  return (
    <section className="section">
      <h1 className="page-title">Checkout</h1>
      <div className="checkout-layout">
        <form className="account-card" onSubmit={submit}>
          <h2>Delivery details</h2>
          <div className="form-grid">
            <label className="full">
              Full name
              <input required name="name" className="form-control" />
            </label>
            <label>
              Phone number
              <input
                required
                name="phone"
                type="tel"
                pattern="^(\+254|254|0)7[0-9]{8}$"
                placeholder="0712345678"
                className="form-control"
              />
            </label>
            <label>
              Email address
              <input required name="email" type="email" className="form-control" />
            </label>
            <label>
              Fulfilment
              <select className="form-control" name="fulfilment">
                <option>Delivery</option>
                <option>Collection</option>
              </select>
            </label>
            <label>
              Delivery location
              <input name="location" className="form-control" />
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
          <p>Pay securely with an M-Pesa STK Push. Your phone will prompt you to enter your PIN.</p>
          <label className="full">
            Amount (KES)
            <input
              aria-label="Amount in Kenyan shillings"
              className="form-control"
              readOnly
              value={total.toLocaleString("en-KE")}
            />
          </label>
          {error && <div className="notice">{error}</div>}
          {paymentState === "pending" && (
            <div className="notice" role="status">
              {loading
                ? "Check your phone and enter your M-Pesa PIN to approve the payment."
                : "Payment is still pending. If you approved the prompt, check the payment status again."}
            </div>
          )}
          {paymentState === "success" && (
            <div className="notice" role="status">
              Payment confirmed. Your order is being prepared.
            </div>
          )}
          {paymentState === "pending" && !loading && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void checkPendingPayment()}
            >
              Check payment status
            </button>
          )}
          <button
            disabled={loading || paymentState === "pending" || paymentState === "success"}
            className="btn btn-primary"
            style={{ width: "100%", marginTop: 20 }}
          >
            {loading ? "Check your phone..." : "Pay with M-Pesa"}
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
