import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "../context/AuthContext";
import { formatCartItemName, supportsTopperName, useCart } from "../lib/store";
import { calculateKgPrice, kgPriceBreakdown } from "../lib/cake-weights";
import { supabase } from "../lib/supabase";
import { sendOrderNotifications } from "../lib/orderNotifications.functions";

export const Route = createFileRoute("/checkout")({ component: Checkout });

function Checkout() {
  const { cart, total, setTopperName } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const sendOrderNotificationsFn = useServerFn(sendOrderNotifications);
  const [method, setMethod] = useState("mpesa");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim() || "Sweet Serenity Customer";
    const phone = String(data.get("phone") || "").trim();
    const email = String(data.get("email") || "").trim();
    const orderDate = String(data.get("date") || "");
    if (!phone || !email || !orderDate) return;
    setLoading(true);
    setError("");

    const reference = `SS-${Date.now().toString().slice(-8)}`;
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
    const primaryOrder = {
      user_email: orderEmail,
      user_name: name,
      cake_name: cakeName || "Cake Order",
      items: orderItems,
      total_price: total,
      status: "pending",
    };
    try {
      const { error: customerError } = await supabase
        .from("customers")
        .upsert({ email, name, full_name: name, phone }, { onConflict: "email" })
        .select("id")
        .single();
      if (customerError) throw customerError;

      let { error: orderError } = await supabase.from("orders").insert(primaryOrder);
      if (orderError && /column .*orders|schema cache/i.test(orderError.message)) {
        ({ error: orderError } = await supabase.from("orders").insert({
          user_email: orderEmail,
          total_price: total,
          status: "pending",
        }));
      }
      if (orderError) throw orderError;
    } catch (orderError) {
      console.error("[Checkout] The order could not be saved.", orderError);
      setError(
        orderError instanceof Error
          ? orderError.message
          : "We could not save your order. Please try again.",
      );
      setLoading(false);
      return;
    }

    let notificationFailed = false;
    const firstItem = cart[0];
    if (firstItem) {
      try {
        const notifications = await sendOrderNotificationsFn({
          data: {
            orderId: reference,
            customerName: name,
            customerEmail: orderEmail,
            customerPhone: phone,
            cakeSlug: firstItem.slug,
            cakeName:
              cart
                .map(
                  (item) =>
                    `${formatCartItemName(item)}, ${item.size}, KSh ${item.price.toLocaleString("en-KE")}`,
                )
                .join("; ") || formatCartItemName(firstItem),
            flavour: firstItem.flavour,
            size: firstItem.size,
            items: cart.map((item) => ({
              name: formatCartItemName(item),
              size: item.size,
              price: item.price,
              quantity: item.quantity,
            })),
            dateNeeded: orderDate,
            deliveryType: String(data.get("fulfilment") || "Delivery"),
            location: String(data.get("location") || "").trim() || "Not specified",
            total,
          },
        });
        notificationFailed = Object.values(notifications).some((sent) => !sent);
      } catch (notificationError) {
        console.error(
          "[Checkout] The order was saved, but notifications could not run.",
          notificationError,
        );
        notificationFailed = true;
      }
    }

    sessionStorage.setItem(
      "sweet-serenity-last-order",
      JSON.stringify({ reference, name, payment: method, total }),
    );
    toast.success("Your order has been placed with the atelier.");
    if (notificationFailed)
      toast.warning("Your order was saved, but one or more confirmations could not be sent.");
    await navigate({ to: "/account" });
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
                pattern="^(\+254|254|0)[0-9]{9}$"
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
          <label>
            <input type="radio" checked={method === "mpesa"} onChange={() => setMethod("mpesa")} />{" "}
            M-PESA STK Push
          </label>
          {error && <div className="notice">{error}</div>}
          <button
            disabled={loading}
            className="btn btn-primary"
            style={{ width: "100%", marginTop: 20 }}
          >
            {loading ? "Placing order..." : "Place Order"}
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
