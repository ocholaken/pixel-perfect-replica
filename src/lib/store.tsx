import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "./supabaseClient";
import { getCakePricing } from "./cake-weights";
import { CAKES } from "../data/cakes";

export type Product = { id?: string; slug: string; name: string; category: string; price: number; image: string; image_url?: string; color_theme?: string; description: string; flavours: string[]; sizes: string[]; sweetness?: string; frosting?: string; active?: boolean; is_active?: boolean };

const topperCakeSlugs = new Set(["tra", "ameso"]);
const renamedCakeSlugs = new Set(["tra", "ameso", "vanilla-berry", "red-velvet", "graduation", "custom-floral", "cupcakes"]);

export const supportsTopperName = (slug: string) => topperCakeSlugs.has(slug);
export const formatCartItemName = (item: { slug: string; name: string; topperName?: string }) => {
  const topperName = item.topperName?.trim();
  return supportsTopperName(item.slug) && topperName ? `${item.name} - Topper: ${topperName}` : item.name;
};
export const formatStoredOrderItemName = (item: { slug?: string; name?: string; display_name?: string; topper_name?: string }) => {
  const cake = CAKES.find((candidate) => candidate.id === item.slug || candidate.slug === item.slug);
  const name = cake && renamedCakeSlugs.has(cake.slug) ? cake.name : item.display_name ?? item.name ?? "";
  const topperName = item.topper_name?.trim();
  return supportsTopperName(item.slug ?? "") && topperName ? `${name} - Topper: ${topperName}` : name;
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
};

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase
      .from("products")
      .select("*")
      .then(({ data, error: queryError }) => {
        if (!active) return;
        const source = data && data.length > 0 ? data : CAKES.map((cake) => ({
          ...cake,
          image: cake.image_url,
          category: cake.category || "Signature",
          active: true,
        }));
        const visible = source
          .map((product) => {
            const record = product as Product;
            const canonicalCake = CAKES.find((cake) => cake.id === record.id || cake.slug === record.slug);
            const resolvedImage = record.image_url || cakeImageUrls[record.image] || record.image;
            return {
              ...record,
              ...(canonicalCake && renamedCakeSlugs.has(canonicalCake.slug)
                ? { name: canonicalCake.name, description: canonicalCake.description }
                : {}),
              image: resolvedImage,
              flavours: Array.isArray(record.flavours) ? record.flavours.map(String) : [],
              sizes: Array.isArray(record.sizes) ? record.sizes.map(String) : [],
              image_url: resolvedImage,
            };
          })
          .filter((product) => {
            const record = product as Product;
            return record.active !== false && record.is_active !== false;
          })
          .sort((a, b) => (Number((a as Product & { sort_order?: number }).sort_order ?? 0) - Number((b as Product & { sort_order?: number }).sort_order ?? 0)));
        setProducts(visible);
        setError(queryError?.message ?? null);
        setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return { products, loading, error };
}
export type CartItem = { key: string; slug: string; name: string; image: string; size: string; flavour: string; price: number; quantity: number; topperName?: string; weightKg?: number; basePrice?: number };
type CartContextValue = { cart: CartItem[]; add: (item: Omit<CartItem,"key"|"quantity"> & {quantity?:number})=>void; setQuantity:(key:string,q:number)=>void; setTopperName:(key:string,name:string)=>void; remove:(key:string)=>void; clear:()=>void; count:number; total:number };
const CartContext = createContext<CartContextValue | null>(null);
export function CartProvider({children}:{children:ReactNode}) { const [cart,setCart]=useState<CartItem[]>([]); useEffect(()=>{try{const stored=JSON.parse(localStorage.getItem("sweet-serenity-cart")||"[]") as CartItem[];setCart(stored.map(item=>{const cake=CAKES.find(candidate=>candidate.id===item.slug||candidate.slug===item.slug);if(!cake)return item;const pricing=getCakePricing(item.slug,item.basePrice??item.price,item.weightKg??1);return{...item,...(renamedCakeSlugs.has(cake.slug)?{name:cake.name}:{}),...(item.slug==="cupcakes"?{size:"Box of 6"}:{size:item.weightKg?item.size:pricing.size,weightKg:item.weightKg??1,basePrice:item.basePrice??item.price})}}))}catch{}},[]); useEffect(()=>{localStorage.setItem("sweet-serenity-cart",JSON.stringify(cart))},[cart]); const add=(item:Omit<CartItem,"key"|"quantity">&{quantity?:number})=>{const quantity=item.quantity||1; const key=`${item.slug}-${item.size}-${item.flavour}-${item.topperName?.trim() ?? ""}`; setCart(old=>{const found=old.find(i=>i.key===key); return found?old.map(i=>i.key===key?{...i,quantity:i.quantity+quantity}:i):[...old,{...item,key,quantity}]})}; const setQuantity=(key:string,q:number)=>setCart(old=>q<=0?old.filter(i=>i.key!==key):old.map(i=>i.key===key?{...i,quantity:q}:i)); const setTopperName=(key:string,name:string)=>setCart(old=>old.map(i=>i.key===key?{...i,topperName:name}:i)); const remove=(key:string)=>setCart(old=>old.filter(i=>i.key!==key)); const clear=()=>setCart([]); const count=cart.reduce((n,i)=>n+i.quantity,0); const total=cart.reduce((n,i)=>n+i.price*i.quantity,0); return <CartContext.Provider value={{cart,add,setQuantity,setTopperName,remove,clear,count,total}}>{children}</CartContext.Provider> }
export function useCart(){const value=useContext(CartContext);if(!value)throw new Error("useCart requires CartProvider");return value}
