import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useCart, formatCartItemName, supportsTopperName } from "../lib/store";
import { kgPriceBreakdown } from "../lib/cake-weights";
import { supabase } from "../lib/supabaseClient";

export const Route = createFileRoute("/cart")({ component: CartPage });

function CartPage() {
  const { cart, setQuantity, setTopperName, remove, total } = useCart();
  const navigate = useNavigate();

  const checkout = async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      toast("Please sign in to continue your atelier experience");
      navigate({ to: "/account", state: { from: { pathname: "/checkout" } } });
      return;
    }
    await navigate({ to: "/checkout" });
  };

  if (!cart.length) {
    return (
      <section className="section empty">
        <h1 className="page-title">Your cart is empty</h1>
        <p>Beautiful celebrations begin with a beautiful cake.</p>
        <Link className="btn btn-primary" to="/shop">
          Explore Cakes
        </Link>
      </section>
    );
  }

  return (
    <section className="section">
      <h1 className="page-title">Your Cart</h1>
      <div className="cart-layout">
        <div>
          {cart.map((item) => (
            <div className="cart-row" key={item.key}>
              <img src={item.image} alt="" />
              <div>
                <strong>
                  {formatCartItemName(item)} - {item.size} - KSh{" "}
                  {(item.price * item.quantity).toLocaleString("en-KE")}
                </strong>
                <div>{item.flavour}</div>
                {item.weightKg !== undefined && (
                  <div className="text-xs text-[#756858]">
                    {kgPriceBreakdown(item.basePrice ?? item.price / item.weightKg, item.weightKg)}
                  </div>
                )}
                {supportsTopperName(item.slug) && (
                  <label className="mt-3 block text-sm">
                    Name for Topper (Optional)
                    <input
                      className="form-control"
                      value={item.topperName ?? ""}
                      onChange={(event) => setTopperName(item.key, event.target.value)}
                      placeholder="e.g. Tra, Ameso"
                    />
                  </label>
                )}
                <div className="qty" style={{ marginTop: 12 }}>
                  <button onClick={() => setQuantity(item.key, item.quantity - 1)}>−</button>
                  <span>{item.quantity}</span>
                  <button onClick={() => setQuantity(item.key, item.quantity + 1)}>+</button>
                </div>
              </div>
              <div>
                <strong>KES {(item.price * item.quantity).toLocaleString()}</strong>
                <button
                  aria-label="Remove"
                  style={{
                    display: "block",
                    border: 0,
                    background: "none",
                    color: "#a44343",
                    marginLeft: "auto",
                  }}
                  onClick={() => remove(item.key)}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
          ))}
        </div>
        <aside className="summary">
          <h2>Order Summary</h2>
          <div className="summary-line">
            <span>Subtotal</span>
            <strong>KES {total.toLocaleString()}</strong>
          </div>
          <div className="summary-line">
            <span>Delivery</span>
            <span>Calculated at checkout</span>
          </div>
          <hr />
          <div className="summary-line">
            <span>Total</span>
            <strong>KES {total.toLocaleString()}</strong>
          </div>
          <button className="btn btn-primary" style={{ width: "100%" }} onClick={checkout}>
            Proceed to Checkout
          </button>
          <Link className="btn" style={{ width: "100%", marginTop: 10 }} to="/shop">
            Continue Shopping
          </Link>
        </aside>
      </div>
    </section>
  );
}
