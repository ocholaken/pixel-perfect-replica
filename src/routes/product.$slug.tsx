import {
  createFileRoute,
  Link,
  useNavigate,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  getCakePricing,
  KG_OPTIONS,
  formatKgDecimal,
  formatKgFraction,
  formatKgLabel,
  kgPriceBreakdown,
  parseCustomKg,
} from "../lib/cake-weights";
import { FALLBACK_CAKE_IMAGE, getSafeCakeImage, useCart, useProducts } from "../lib/store";
import { CAKES } from "../data/cakes";

export const Route = createFileRoute("/product/$slug")({
  component: ProductPage,
  errorComponent: ProductErrorComponent,
});

function ProductErrorComponent({ reset }: ErrorComponentProps) {
  return (
    <section className="section empty">
      <h1 className="page-title">This cake page could not load</h1>
      <button type="button" className="btn btn-primary" onClick={reset}>
        Try again
      </button>
    </section>
  );
}

function ProductPage() {
  const { slug } = Route.useParams();
  const { products, loading } = useProducts();
  const navigate = useNavigate();
  const databaseProduct = products.find((item) => item.slug === slug || item.id === slug);
  const localCake = CAKES.find((item) => item.slug === slug || item.id === slug);
  const product = useMemo(
    () =>
      databaseProduct ??
      (localCake
        ? {
            ...localCake,
            image: getSafeCakeImage(localCake.image_url),
            category: localCake.category || "Signature",
            active: true,
          }
        : undefined),
    [databaseProduct, localCake],
  );
  const [flavour, setFlavour] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedKg, setSelectedKg] = useState<number | undefined>();
  const [customKg, setCustomKg] = useState("");
  const [customKgSelected, setCustomKgSelected] = useState(false);
  const { add } = useCart();

  useEffect(() => {
    if (product) {
      setFlavour(product.flavours[0] ?? "");
      setSelectedKg(undefined);
      setCustomKg("");
      setCustomKgSelected(false);
    }
  }, [product]);

  if (loading && !product)
    return (
      <section className="section">
        <p>Loading cake...</p>
      </section>
    );
  if (!product)
    return (
      <section className="section">
        <h1 className="page-title">Cake not found</h1>
        <Link className="btn" to="/shop">
          Back to cakes
        </Link>
      </section>
    );

  const customWeight = customKgSelected ? parseCustomKg(customKg) : undefined;
  const effectiveKg = customKgSelected ? customWeight : selectedKg;
  const selectedPrice =
    effectiveKg === undefined
      ? undefined
      : getCakePricing(product.slug, Number(product.price), effectiveKg, product.sizePrices).price;

  return (
    <section className="section">
      <Link to="/shop" style={{ color: "#9a6d2f" }}>
        ← Back to cakes
      </Link>
      <div className="detail-layout" style={{ marginTop: 25 }}>
        <img
          className="detail-image"
          src={getSafeCakeImage(product.image)}
          alt={product.name}
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = FALLBACK_CAKE_IMAGE;
          }}
        />
        <div className="detail-content">
          <span className="eyebrow">{product.category}</span>
          <h1>{product.name}</h1>
          <div className="price" style={{ fontSize: 24 }}>
            {selectedPrice === undefined
              ? "Please select a cake size to continue."
              : `KES ${selectedPrice.toLocaleString()}`}
          </div>
          <p>{product.description}</p>
          <div className="option-grid">
            <div className="col-span-full">
              <label>Select Size</label>
              <p className="mt-2 text-sm text-[#756858]">
                {effectiveKg === undefined
                  ? "Please select a cake size to continue."
                  : selectedPrice ===
                      getCakePricing(product.slug, Number(product.price), effectiveKg).price
                    ? kgPriceBreakdown(Number(product.price), effectiveKg)
                    : `Size price KSh ${(selectedPrice ?? 0).toLocaleString("en-KE")}`}{" "}
                × {quantity} = KSh {((selectedPrice ?? 0) * quantity).toLocaleString("en-KE")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {KG_OPTIONS.map((kg) => (
                  <button
                    key={kg}
                    type="button"
                    onClick={() => {
                      setSelectedKg(kg);
                      setCustomKgSelected(false);
                    }}
                    className={`rounded-full border px-3 py-2 text-sm ${!customKgSelected && selectedKg === kg ? "border-[#E91E63] bg-[#E91E63] text-white" : "border-[#E3D2AE] bg-white text-[#756858]"}`}
                  >
                    <span className="font-bold">{formatKgFraction(kg)} Kg</span>
                    <small className="ml-1 text-[10px]">({formatKgDecimal(kg)} Kg)</small>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setCustomKgSelected(true);
                    setCustomKg("");
                  }}
                  className={`rounded-full border px-4 py-2 text-sm font-bold ${customKgSelected ? "border-[#E91E63] bg-[#E91E63] text-white" : "border-[#E3D2AE] bg-white text-[#756858]"}`}
                >
                  Custom
                </button>
              </div>
              {customKgSelected && (
                <label className="mt-4 block text-sm font-semibold">
                  Custom Kg
                  <input
                    type="number"
                    min="0.25"
                    step="any"
                    value={customKg}
                    onChange={(event) => setCustomKg(event.target.value)}
                    className="form-control mt-1"
                    placeholder="e.g. 0.25, 1.25, 2.5"
                  />
                  {effectiveKg !== undefined && (
                    <span className="mt-1 block text-xs text-[#756858]">
                      {formatKgLabel(effectiveKg)} ({formatKgDecimal(effectiveKg)} Kg)
                    </span>
                  )}
                </label>
              )}
            </div>
            <div>
              <label>Flavour</label>
              <select value={flavour} onChange={(event) => setFlavour(event.target.value)}>
                {product.flavours.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Quantity</label>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(event) => setQuantity(Math.max(1, +event.target.value))}
              />
            </div>
          </div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              className="btn btn-primary"
              disabled={effectiveKg === undefined}
              onClick={() => {
                const pricing = getCakePricing(
                  product.slug,
                  Number(product.price),
                  effectiveKg ?? 1,
                  product.sizePrices,
                );
                add({
                  slug: product.slug,
                  name: product.name,
                  image: product.image,
                  ...pricing,
                  flavour: flavour || product.flavours[0] || "Signature selection",
                  quantity,
                });
                toast.success(`${product.name} added to your cart`);
              }}
            >
              Add to Cart — KES {((selectedPrice ?? 0) * quantity).toLocaleString()}
            </button>
            <button
              type="button"
              disabled={effectiveKg === undefined}
              className="btn btn-primary"
              onClick={() => {
                if (effectiveKg === undefined) return;
                const pricing = getCakePricing(
                  product.slug,
                  Number(product.price),
                  effectiveKg,
                  product.sizePrices,
                );
                add({
                  slug: product.slug,
                  name: product.name,
                  image: product.image,
                  ...pricing,
                  flavour: flavour || product.flavours[0] || "Signature selection",
                  quantity,
                });
                void navigate({ to: "/cart" });
              }}
            >
              Order Now
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
