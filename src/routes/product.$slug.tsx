import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getCakePricing, KG_OPTIONS, formatKgDecimal, formatKgFraction, formatKgLabel, kgPriceBreakdown, parseCustomKg } from "../lib/cake-weights";
import { useCart, useProducts } from "../lib/store";

export const Route = createFileRoute("/product/$slug")({ component: ProductPage });

function ProductPage() {
  const { slug } = Route.useParams();
  const { products, loading } = useProducts();
  const product = products.find((item) => item.slug === slug || item.id === slug);
  const [flavour, setFlavour] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedKg, setSelectedKg] = useState(1);
  const [customKg, setCustomKg] = useState("");
  const [customKgSelected, setCustomKgSelected] = useState(false);
  const { add } = useCart();

  useEffect(() => {
    if (product) {
      setFlavour(product.flavours[0] ?? "");
      setSelectedKg(1);
      setCustomKg("");
      setCustomKgSelected(false);
    }
  }, [product]);

  if (loading) return <section className="section"><p>Loading cake...</p></section>;
  if (!product) return <section className="section"><h1 className="page-title">Cake not found</h1><Link className="btn" to="/shop">Back to cakes</Link></section>;

  const customWeight = customKgSelected ? parseCustomKg(customKg) : undefined;
  const effectiveKg = customKgSelected ? customWeight : selectedKg;
  const isCupcakeBox = product.slug === "cupcakes";
  const selectedPrice = isCupcakeBox
    ? Number(product.price)
    : effectiveKg === undefined
      ? undefined
      : getCakePricing(product.slug, Number(product.price), effectiveKg).price;

  return <section className="section">
    <Link to="/shop" style={{ color: "#9a6d2f" }}>← Back to cakes</Link>
    <div className="detail-layout" style={{ marginTop: 25 }}>
      <img className="detail-image" src={product.image} alt={product.name} />
      <div className="detail-content">
        <span className="eyebrow">{product.category}</span><h1>{product.name}</h1>
        <div className="price" style={{ fontSize: 24 }}>{selectedPrice === undefined ? "Enter a valid Kg amount" : `KES ${selectedPrice.toLocaleString()}`}</div>
        <p>{product.description}</p>
        <div className="option-grid">
          {isCupcakeBox ? (
            <div><label>Sold by</label><p>Box of 6</p></div>
          ) : (
            <div className="col-span-full">
              <label>Kg</label>
              <p className="mt-2 text-sm text-[#756858]">{effectiveKg === undefined ? "Enter a valid Kg amount" : kgPriceBreakdown(Number(product.price), effectiveKg)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {KG_OPTIONS.map((kg) => (
                  <button key={kg} type="button" onClick={() => { setSelectedKg(kg); setCustomKgSelected(false); }} className={`rounded-full border px-3 py-2 text-sm ${!customKgSelected && selectedKg === kg ? "border-[#E91E63] bg-[#E91E63] text-white" : "border-[#E3D2AE] bg-white text-[#756858]"}`}>
                    <span className="font-bold">{formatKgFraction(kg)} Kg</span>
                    <small className="ml-1 text-[10px]">({formatKgDecimal(kg)} Kg)</small>
                  </button>
                ))}
                <button type="button" onClick={() => { setCustomKgSelected(true); setCustomKg(""); }} className={`rounded-full border px-4 py-2 text-sm font-bold ${customKgSelected ? "border-[#E91E63] bg-[#E91E63] text-white" : "border-[#E3D2AE] bg-white text-[#756858]"}`}>Custom Kg</button>
              </div>
              {customKgSelected && (
                <label className="mt-4 block text-sm font-semibold">
                  Custom Kg
                  <input type="number" min="0.25" step="any" value={customKg} onChange={(event) => setCustomKg(event.target.value)} className="form-control mt-1" placeholder="e.g. 0.25, 1.25, 2.5" />
                  {effectiveKg !== undefined && <span className="mt-1 block text-xs text-[#756858]">{formatKgLabel(effectiveKg)} ({formatKgDecimal(effectiveKg)} Kg)</span>}
                </label>
              )}
            </div>
          )}
          <div><label>Flavour</label><select value={flavour} onChange={(event) => setFlavour(event.target.value)}>{product.flavours.map((item) => <option key={item}>{item}</option>)}</select></div>
          <div><label>Quantity</label><input type="number" min="1" value={quantity} onChange={(event) => setQuantity(Math.max(1, +event.target.value))} /></div>
        </div>
        <button className="btn btn-primary" disabled={!isCupcakeBox && effectiveKg === undefined} onClick={() => { const pricing = getCakePricing(product.slug, Number(product.price), effectiveKg ?? 1); add({ slug: product.slug, name: product.name, image: product.image, ...pricing, flavour: flavour || product.flavours[0] || "Signature selection", quantity }); toast.success(`${product.name} added to your cart`); }}>Add to Cart — KES {((selectedPrice ?? 0) * quantity).toLocaleString()}</button>
      </div>
    </div>
  </section>;
}
