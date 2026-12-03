import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "./supabase";
import { getCakePricing, readSizePrices } from "./cake-weights";
import { CAKES } from "../data/cakes";

export type Product = {
  id?: string;
  slug: string;
  name: string;
  category: string;
  price: number;
  image: string;
  image_url?: string;
  color_theme?: string;
  description: string;
  flavours: string[];
  sizes: string[];
  sizePrices?: Record<string, number>;
  sweetness?: string;
  frosting?: string;
  active?: boolean;
  is_active?: boolean;
};

export const FALLBACK_CAKE_IMAGE = "/placeholder-cake.jpg";

export function getSafeCakeImage(image?: string | null): string {
  if (!image || image.toLowerCase().endsWith("/ameso.jpg")) return FALLBACK_CAKE_IMAGE;
  return cakeImageUrls[image] ?? image;
}

const topperCakeSlugs = new Set(["tra", "ameso"]);
const renamedCakeSlugs = new Set([
  "tra",
  "ameso",
  "vanilla-berry",
  "red-velvet",
  "graduation",
  "custom-floral",
  "cupcakes",
]);

export const supportsTopperName = (slug: string) => topperCakeSlugs.has(slug);
export const formatCartItemName = (item: { slug: string; name: string; topperName?: string }) => {
  const topperName = item.topperName?.trim();
  return supportsTopperName(item.slug) && topperName
    ? `${item.name} - Topper: ${topperName}`
    : item.name;
};
export const formatStoredOrderItemName = (item: {
  slug?: string;
  name?: string;
  display_name?: string;
  topper_name?: string;
}) => {
  const cake = CAKES.find(
    (candidate) => candidate.id === item.slug || candidate.slug === item.slug,
  );
  const name =
    cake && renamedCakeSlugs.has(cake.slug) ? cake.name : (item.display_name ?? item.name ?? "");
  const topperName = item.topper_name?.trim();
  return supportsTopperName(item.slug ?? "") && topperName
    ? `${name} - Topper: ${topperName}`
    : name;
};

const cakeImageUrls: Record<string, string> = {
  "/images/cakes/birthday.jpg": "/images/cakes/birthday.jpg",
  "/images/cakes/chocolate-fudge.jpg": "/images/cakes/chocolate-fudge.jpg",
  "/images/cakes/cupcakes.jpg": "/images/cakes/cupcakes.jpg",
  "/images/cakes/custom-floral.jpg": "/images/cakes/custom-floral.jpg",
  "/images/cakes/graduation.jpg": "/images/cakes/graduation.jpg",
  "/images/cakes/red-velvet.jpg": "/images/cakes/red-velvet.jpg",
  "/images/cakes/vanilla-berry.jpg": "/images/cakes/vanilla-berry.jpg",
  "/images/cakes/wedding-blush.jpg": "/images/cakes/wedding-blush.jpg",
  "/images/cakes/wedding-ivory.jpg": "/images/cakes/wedding-ivory.jpg",
  "/images/cakes/Tra.jpg": "/images/cakes/Tra.jpg",
  "/images/cakes/baby-shower.jpg": "/images/cakes/baby-shower.jpg",
  "/cakes/Ameso.jpg": FALLBACK_CAKE_IMAGE,
};

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.resolve()
      .then(() => supabase.from("products").select("*"))
      .then(({ data, error: queryError }) => {
        if (!active) return;
        const databaseProducts = data ?? [];
        const source = [
          ...databaseProducts,
          ...CAKES.filter(
            (cake) =>
              !databaseProducts.some(
                (product) => product.slug === cake.slug || product.id === cake.id,
              ),
          ).map((cake) => ({
            ...cake,
            image: cake.image_url,
            category: cake.category || "Signature",
            active: true,
          })),
        ];
        const visible = source
          .map((product) => {
            const record = product as Product;
            const canonicalCake = CAKES.find(
              (cake) => cake.id === record.id || cake.slug === record.slug,
            );
            const storedSizePrices = (record as Product & { sizes: unknown }).sizes;
            const previousSizes = Array.isArray(storedSizePrices)
              ? storedSizePrices
              : storedSizePrices && typeof storedSizePrices === "object"
                ? (storedSizePrices as { previousSizes?: unknown }).previousSizes
                : [];
            const resolvedImage = getSafeCakeImage(record.image_url || record.image);
            return {
              ...record,
              ...(canonicalCake && renamedCakeSlugs.has(canonicalCake.slug)
                ? { name: canonicalCake.name, description: canonicalCake.description }
                : {}),
              image: resolvedImage,
              flavours: Array.isArray(record.flavours) ? record.flavours.map(String) : [],
              sizes: Array.isArray(previousSizes) ? previousSizes.map(String) : [],
              sizePrices: readSizePrices(storedSizePrices),
              image_url: resolvedImage,
            };
          })
          .filter((product) => {
            const record = product as Product;
            return record.active !== false && record.is_active !== false;
          })
          .sort(
            (a, b) =>
              Number((a as Product & { sort_order?: number }).sort_order ?? 0) -
              Number((b as Product & { sort_order?: number }).sort_order ?? 0),
          );
        setProducts(visible);
        setError(queryError?.message ?? null);
        setLoading(false);
      })
      .catch((queryError: unknown) => {
        if (!active) return;
        console.warn("Using the local cake catalog after the product query failed.", queryError);
        setProducts(
          CAKES.map((cake) => ({
            ...cake,
            image: getSafeCakeImage(cake.image_url),
            category: cake.category || "Signature",
            active: true,
          })),
        );
        setError(queryError instanceof Error ? queryError.message : "Unable to load products.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { products, loading, error };
}
export type CartItem = {
  key: string;
  slug: string;
  name: string;
  image: string;
  size: string;
  flavour: string;
  price: number;
  quantity: number;
  topperName?: string;
  weightKg?: number;
  basePrice?: number;
};
type CartContextValue = {
  cart: CartItem[];
  add: (item: Omit<CartItem, "key" | "quantity"> & { quantity?: number }) => void;
  setQuantity: (key: string, q: number) => void;
  setTopperName: (key: string, name: string) => void;
  remove: (key: string) => void;
  clear: () => void;
  count: number;
  total: number;
};
const CartContext = createContext<CartContextValue | null>(null);
export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const cartRef = useRef<CartItem[]>([]);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("sweet-serenity-cart") || "[]") as CartItem[];
      const restoredCart = stored.map((item) => {
        const cake = CAKES.find(
          (candidate) => candidate.id === item.slug || candidate.slug === item.slug,
        );
        if (!cake) return { ...item, image: getSafeCakeImage(item.image) };
        const name = renamedCakeSlugs.has(cake.slug) ? cake.name : item.name;
        if (item.slug === "cupcakes" && item.size === "Box of 6" && item.weightKg === undefined) {
          return { ...item, name, image: getSafeCakeImage(item.image) };
        }
        const pricing = getCakePricing(item.slug, item.basePrice ?? item.price, item.weightKg ?? 1);
        return {
          ...item,
          name,
          image: getSafeCakeImage(item.image),
          size: item.weightKg !== undefined ? item.size : pricing.size,
          weightKg: item.weightKg ?? 1,
          basePrice: item.basePrice ?? item.price,
        };
      });
      cartRef.current = restoredCart;
      setCart(restoredCart);
    } catch (error) {
      console.warn("Could not restore the saved cart; starting with an empty cart.", error);
      cartRef.current = [];
      setCart([]);
    } finally {
      setRestored(true);
    }
  }, []);
  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem("sweet-serenity-cart", JSON.stringify(cart));
    } catch (error) {
      console.warn("Could not persist the shopping cart.", error);
    }
  }, [cart, restored]);

  const updateCart = (update: (current: CartItem[]) => CartItem[]) => {
    const next = update(cartRef.current);
    cartRef.current = next;
    try {
      localStorage.setItem("sweet-serenity-cart", JSON.stringify(next));
    } catch (error) {
      console.warn("Could not persist the shopping cart.", error);
    }
    setCart(next);
  };

  const add = (item: Omit<CartItem, "key" | "quantity"> & { quantity?: number }) => {
    const quantity = item.quantity || 1;
    const key = `${item.slug}-${item.size}-${item.flavour}-${item.topperName?.trim() ?? ""}`;
    const safeItem = { ...item, image: getSafeCakeImage(item.image) };
    updateCart((old) => {
      const found = old.find((cartItem) => cartItem.key === key);
      return found
        ? old.map((cartItem) =>
            cartItem.key === key
              ? { ...cartItem, quantity: cartItem.quantity + quantity }
              : cartItem,
          )
        : [...old, { ...safeItem, key, quantity }];
    });
  };
  const setQuantity = (key: string, quantity: number) =>
    updateCart((old) =>
      quantity <= 0
        ? old.filter((item) => item.key !== key)
        : old.map((item) => (item.key === key ? { ...item, quantity } : item)),
    );
  const setTopperName = (key: string, name: string) =>
    updateCart((old) =>
      old.map((item) => (item.key === key ? { ...item, topperName: name } : item)),
    );
  const remove = (key: string) => updateCart((old) => old.filter((item) => item.key !== key));
  const clear = () => updateCart(() => []);
  const count = cart.reduce((quantity, item) => quantity + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{ cart, add, setQuantity, setTopperName, remove, clear, count, total }}
    >
      {children}
    </CartContext.Provider>
  );
}
export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart requires CartProvider");
  return value;
}
