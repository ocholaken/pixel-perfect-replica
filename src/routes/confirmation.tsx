import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useCart } from "../lib/store";

export const Route = createFileRoute("/confirmation")({
  validateSearch: (search) => ({ reference: String(search["reference"] || "") }),
  component: Confirmation,
});

function Confirmation() {
  const { reference } = Route.useSearch();
  const { clear } = useCart();
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    if (cleared) return;
    clear();
    setCleared(true);
  }, [clear, cleared]);

  return (
    <section className="section empty">
      <div style={{ fontSize: 60, color: "#C6A15B" }} aria-hidden="true">
        ✓
      </div>
      <span className="eyebrow">Payment confirmed</span>
      <h1 className="page-title">Thank you for celebrating with us</h1>
      <p>
        Your M-Pesa payment is confirmed. Your order reference is <strong>{reference}</strong>.
      </p>
      <p>Our team will contact you to confirm your order details and fulfilment.</p>
      <Link className="btn btn-primary" to="/account">
        Track Your Order
      </Link>
    </section>
  );
}
