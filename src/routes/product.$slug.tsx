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
  formatKgDecimal,
  formatKgFraction,
  formatKgLabel,
  parseCustomKg,
} from "../lib/cake-weights";
import { FALLBACK_CAKE_IMAGE, getSafeCakeImage, useCart, useProducts } from "../lib/store";
import { CAKES } from "../data/cakes";
import { PREMIUM_FLAVOURS, STANDARD_FLAVOURS } from "../data/flavours";
import { supabase } from "../lib/supabase";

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

function parseSizeKg(name: string): number | undefined {
  const match = name
    .trim()
    .match(/^(\d+(?:\.\d+)?|\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+)\s*(?:kg|kilograms?)?$/i);
  if (!match) return undefined;
  const value = match[1].trim();
  const fraction = value.match(/^(\d+)(?:\s+(\d+))?\s*\/\s*(\d+)$/);
  let kg: number;
  if (fraction) {
    const denominator = Number(fraction[3]);
    if (denominator === 0) return undefined;
    const numerator =
      fraction[2] === undefined
        ? Number(fraction[1])
        : Number(fraction[1]) * denominator + Number(fraction[2]);
    kg = numerator / denominator;
  } else {
    kg = Number(value);
  }
  return Number.isFinite(kg) && kg > 0 ? kg : undefined;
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
  const [sizePrices, setSizePrices] = useState<Record<string, number>>({});
  const [pricingLoading, setPricingLoading] = useState(true);
  const [pricingError, setPricingError] = useState("");
  const { add } = useCart();

  useEffect(() => {
    let active = true;
    const productId = databaseProduct?.id;

    if (!productId) {
      setSizePrices({});
      setPricingLoading(false);
      setPricingError("");
      return () => {
        active = false;
      };
    }

    setSizePrices({});
    setPricingLoading(true);
    setPricingError("");
    const loadSizePrices = async () => {
      const [sizesResult, pricingResult] = await Promise.all([
        supabase.from("sizes").select("id,name"),
        supabase.from("size_pricing").select("size_id,price").eq("product_id", productId),
      ]);
      if (sizesResult.error) throw new Error(sizesResult.error.message);
      if (pricingResult.error) throw new Error(pricingResult.error.message);

      const sizeNames = new Map(
        ((sizesResult.data ?? []) as Array<{ id: string; name: string }>).map((size) => [
          size.id,
          size.name,
        ]),
      );
      const nextPrices: Record<string, number> = {};
      for (const row of (pricingResult.data ?? []) as Array<{
        size_id: string;
        price: number;
      }>) {
        const kg = parseSizeKg(sizeNames.get(row.size_id) ?? "");
        const price = Number(row.price);
        if (kg !== undefined && Number.isFinite(price) && price >= 0) {
          nextPrices[String(kg)] = price;
        }
      }

      if (!active) return;
      setSizePrices(nextPrices);
      setPricingError("");
      setPricingLoading(false);
    };

    const refreshSizePrices = () => {
      void loadSizePrices().catch((error: unknown) => {
        if (!active) return;
        console.error("[Product] Size prices could not be loaded.", error);
        setSizePrices({});
        setPricingError("Size prices could not be loaded. Please try again later.");
        setPricingLoading(false);
      });
    };
    refreshSizePrices();

    const channel = supabase
      .channel(`product-size-pricing-${productId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "size_pricing",
          filter: `product_id=eq.${productId}`,
        },
        refreshSizePrices,
      )
      .subscribe();
    window.addEventListener("focus", refreshSizePrices);

    return () => {
      active = false;
      window.removeEventListener("focus", refreshSizePrices);
      void supabase.removeChannel(channel);
    };
  }, [databaseProduct?.id]);

  useEffect(() => {
    if (product) {
      setFlavour(product.flavours[0] ?? STANDARD_FLAVOURS[0]);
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

  const flavourGroups =
    product.flavours.length > 0
      ? [{ label: "Available flavours", flavours: product.flavours }]
      : [
          { label: "Standard flavours", flavours: STANDARD_FLAVOURS },
          { label: "Premium flavours", flavours: PREMIUM_FLAVOURS },
        ];
  const availableFlavours = flavourGroups.flatMap((group) => group.flavours);
  const availableKgSizes = Object.keys(sizePrices)
    .map(Number)
    .filter((kg) => Number.isFinite(kg) && kg > 0)
    .sort((left, right) => left - right);
  const customWeight = customKgSelected ? parseCustomKg(customKg) : undefined;
  const effectiveKg = customKgSelected ? customWeight : selectedKg;
  const selectedPrice = effectiveKg === undefined ? undefined : sizePrices[String(effectiveKg)];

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
              ? pricingLoading
                ? "Loading size prices..."
                : pricingError || "Choose a size to see the price."
              : `KES ${selectedPrice.toLocaleString()}`}
          </div>
          <p>{product.description}</p>
          <div className="option-grid">
            <div className="col-span-full">
              <label>Choose a size</label>
              <p className="mt-2 text-sm text-[#756858]">
                {effectiveKg === undefined
                  ? pricingError || "Choose a size to see the price."
                  : selectedPrice === undefined
                    ? "No price is set for this size."
                    : `Size price KSh ${selectedPrice.toLocaleString("en-KE")} × ${quantity} = KSh ${(selectedPrice * quantity).toLocaleString("en-KE")}`}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {availableKgSizes.map((kg) => (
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
                {!pricingLoading && availableKgSizes.length === 0 && (
                  <p className="text-sm text-[#756858]">
                    {pricingError || "No size prices are available for this cake."}
                  </p>
                )}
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
                  Custom size (kg)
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
              <label htmlFor="cake-flavour">Choose a flavour</label>
              <select
                id="cake-flavour"
                value={flavour}
                onChange={(event) => setFlavour(event.target.value)}
              >
                {flavourGroups.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.flavours.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <p className="mt-2 text-xs leading-5 text-[#756858]">
                The price shown is for this cake and size. We’ll confirm any flavour price difference
                before baking.
              </p>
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
              disabled={effectiveKg === undefined || selectedPrice === undefined}
              onClick={() => {
                if (effectiveKg === undefined || selectedPrice === undefined) return;
                const pricing = getCakePricing(
                  product.slug,
                  selectedPrice,
                  effectiveKg,
                  sizePrices,
                );
                add({
                  slug: product.slug,
                  name: product.name,
                  image: product.image,
                  ...pricing,
                  flavour: flavour || availableFlavours[0],
                  quantity,
                });
                toast.success(`${product.name} added to your cart`);
              }}
            >
              {selectedPrice === undefined
                ? "Add to Cart"
                : `Add to Cart — KES ${(selectedPrice * quantity).toLocaleString()}`}
            </button>
            <button
              type="button"
              disabled={effectiveKg === undefined || selectedPrice === undefined}
              className="btn btn-primary"
              onClick={() => {
                if (effectiveKg === undefined || selectedPrice === undefined) return;
                const pricing = getCakePricing(
                  product.slug,
                  selectedPrice,
                  effectiveKg,
                  sizePrices,
                );
                add({
                  slug: product.slug,
                  name: product.name,
                  image: product.image,
                  ...pricing,
                  flavour: flavour || availableFlavours[0],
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
