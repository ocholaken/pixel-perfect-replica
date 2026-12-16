import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { sendOrderNotifications } from "../lib/orderNotifications.functions";
import { formatCartItemName, useCart } from "../lib/store";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/confirmation")({
  validateSearch: (search) => ({
    reference: String(search["reference"] || ""),
    order_id: String(search["order_id"] || ""),
  }),
  component: Confirmation,
});

type PaymentStatus = "checking" | "pending" | "paid" | "failed" | "error";
type PendingOrder = {
  name?: string;
  email?: string;
  phone?: string;
  date?: string;
  deliveryType?: string;
  location?: string;
};

function Confirmation() {
  const { reference, order_id: orderId } = Route.useSearch();
  const { cart, clear, total } = useCart();
  const sendOrderNotificationsFn = useServerFn(sendOrderNotifications);
  const notifyOrder = useRef(sendOrderNotificationsFn);
  notifyOrder.current = sendOrderNotificationsFn;
  const clearCart = useRef(clear);
  clearCart.current = clear;
  const paidHandled = useRef(false);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("checking");

  useEffect(() => {
    paidHandled.current = false;
  }, [orderId]);

  useEffect(() => {
    let cancelled = false;

    const verifyPayment = async () => {
      if (!orderId) {
        setPaymentStatus("error");
        return;
      }

      try {
        for (let attempt = 0; attempt < 120; attempt += 1) {
          if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 2500));
          if (cancelled) return;

          const { data, error } = await supabase.functions.invoke("paystack-status", {
            body: { order_id: orderId },
          });
          if (error) throw new Error(error.message);
          if (data?.status === "paid") {
            if (!paidHandled.current) {
              paidHandled.current = true;
              const firstItem = cart[0];
              const notificationKey = `sweet-serenity-notifications-sent-${orderId}`;
              let storedOrder: PendingOrder | null = null;
              try {
                storedOrder = JSON.parse(
                  sessionStorage.getItem("sweet-serenity-pending-order") || "null",
                ) as PendingOrder | null;
              } catch (storageError) {
                console.warn(
                  "[Confirmation] Saved order details could not be restored.",
                  storageError,
                );
              }
              let notificationsAlreadySent = false;
              try {
                notificationsAlreadySent = sessionStorage.getItem(notificationKey) === "true";
              } catch (storageError) {
                console.warn(
                  "[Confirmation] Notification status could not be checked.",
                  storageError,
                );
              }
              if (
                firstItem &&
                storedOrder?.name &&
                storedOrder.email &&
                storedOrder.phone &&
                storedOrder.date &&
                !notificationsAlreadySent
              ) {
                try {
                  sessionStorage.setItem(notificationKey, "true");
                } catch (storageError) {
                  console.warn(
                    "[Confirmation] Notification status could not be saved.",
                    storageError,
                  );
                }
                void notifyOrder
                  .current({
                    data: {
                      orderId: reference || orderId,
                      customerName: storedOrder.name,
                      customerEmail: storedOrder.email,
                      customerPhone: storedOrder.phone,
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
                      dateNeeded: storedOrder.date,
                      deliveryType: storedOrder.deliveryType ?? "Delivery",
                      location: storedOrder.location ?? "Not specified",
                      total,
                    },
                  })
                  .catch((notificationError: unknown) => {
                    console.error(
                      "[Confirmation] Payment succeeded, but order notifications could not run.",
                      notificationError,
                    );
                  });
              }
            }
            clearCart.current();
            if (!cancelled) setPaymentStatus("paid");
            return;
          }
          if (data?.status === "failed") {
            if (!cancelled) setPaymentStatus("failed");
            return;
          }
          if (data?.status !== "pending") {
            throw new Error("The payment status response was invalid.");
          }
          if (!cancelled) setPaymentStatus("pending");
        }
      } catch (error) {
        console.error("[Confirmation] Payment status could not be verified.", error);
        if (!cancelled) setPaymentStatus("error");
      }
    };

    void verifyPayment();
    return () => {
      cancelled = true;
    };
  }, [cart, orderId, reference, total]);

  return (
    <section className="section empty">
      {paymentStatus === "paid" ? (
        <>
          <div style={{ fontSize: 60, color: "#C6A15B" }} aria-hidden="true">
            ✓
          </div>
          <span className="eyebrow">Payment confirmed</span>
          <h1 className="page-title">Thank you for celebrating with us</h1>
          <p>
            Your M-PESA payment is confirmed. Your order reference is{" "}
            <strong>{reference || orderId}</strong>.
          </p>
          <p>Our team will contact you to confirm your order details and fulfilment.</p>
          <Link className="btn btn-primary" to="/account">
            Track Your Order
          </Link>
        </>
      ) : paymentStatus === "failed" ? (
        <>
          <span className="eyebrow">Payment not completed</span>
          <h1 className="page-title">Your M-PESA payment did not go through</h1>
          <p>
            Your order has not been marked as paid. Return to checkout to place a new payment
            request.
          </p>
          <Link className="btn btn-primary" to="/checkout">
            Return to checkout
          </Link>
        </>
      ) : paymentStatus === "error" ? (
        <>
          <span className="eyebrow">Payment status unavailable</span>
          <h1 className="page-title">We could not verify your payment yet</h1>
          <p>
            Do not pay again until you have checked your M-PESA messages or contacted SweetSerenity.
            {orderId ? (
              <>
                {" "}
                Your order ID is <strong>{orderId}</strong>.
              </>
            ) : null}
          </p>
          <Link className="btn btn-primary" to="/account">
            Track Your Order
          </Link>
        </>
      ) : (
        <>
          <span className="eyebrow">Payment processing</span>
          <h1 className="page-title">Check your phone for the M-PESA prompt</h1>
          <p>
            Enter your PIN to approve the payment. We will show confirmation once Paystack verifies
            it
            {reference ? (
              <>
                {" "}
                for order <strong>{reference}</strong>
              </>
            ) : (
              ""
            )}
            .
          </p>
          {paymentStatus === "pending" && (
            <p>Still waiting for Paystack to confirm the payment...</p>
          )}
        </>
      )}
    </section>
  );
}
