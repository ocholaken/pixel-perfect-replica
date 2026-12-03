import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, ShoppingBag, X } from "lucide-react";
import { motion, useScroll, useTransform, type Variants } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CAKES } from "../data/cakes";
import { getCakePricing, KG_OPTIONS, formatKgDecimal, formatKgFraction, formatKgLabel, kgPriceBreakdown, parseCustomKg } from "../lib/cake-weights";
import { useCart } from "../lib/store";

export const Route = createFileRoute("/shop")({ component: Shop });

const filters = ["All", "Signature", "Fruita & Fresh", "Luxury", "Classic"] as const;
const gridVariants: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08, delayChildren: 0.15 },
  },
};
const cardVariants: Variants = {
  hidden: { opacity: 0, y: 40, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
  },
};

function Shop() {
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroY = useTransform(heroProgress, [0, 1], [0, 50]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [selected, setSelected] = useState<(typeof CAKES)[number] | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedKg, setSelectedKg] = useState(1);
  const [customKg, setCustomKg] = useState("");
  const [customKgSelected, setCustomKgSelected] = useState(false);
  const { add } = useCart();

  const searching = search.trim().length > 0;
  const shown = useMemo(() => CAKES.filter((cake) => {
    const category = cake.category || "Signature";
    const matchesFilter = filter === "All" || category === filter;
    const haystack = `${cake.name} ${cake.description} ${category}`.toLowerCase();
    return matchesFilter && (!searching || haystack.includes(search.trim().toLowerCase()));
  }), [filter, search, searching]);

  const addCake = (cake: (typeof CAKES)[number], amount = 1, kg = 1) => {
    const pricing = getCakePricing(cake.slug, cake.price, kg);
    add({ slug: cake.slug, name: cake.name, image: cake.image_url, ...pricing, flavour: cake.flavours[0] ?? "Atelier selection", quantity: amount });
    toast.success(`${cake.name} added to your cart`);
  };

  const openCake = (cake: (typeof CAKES)[number]) => { setQuantity(1); setSelectedKg(1); setCustomKg(""); setCustomKgSelected(false); setSelected(cake); };
  const customWeight = customKgSelected ? parseCustomKg(customKg) : undefined;
  const effectiveKg = customKgSelected ? customWeight : selectedKg;
  const selectedPrice = selected ? (selected.slug === "cupcakes" ? selected.price : effectiveKg ? getCakePricing(selected.slug, selected.price, effectiveKg).price : undefined) : undefined;
  const categories = ["Signature", "Fruita & Fresh", "Luxury", "Classic"] as const;

  return (
    <main className="min-h-screen w-full overflow-x-clip bg-[#FDFBF7] px-4 py-12 text-[#2B2118]">
      <div className="mx-auto w-full max-w-7xl px-4">
        <motion.header
          ref={heroRef}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="relative isolate overflow-hidden text-center"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
            <motion.img
              src="/images/cakes/hero.jpg"
              alt=""
              style={{ y: heroY }}
              className="absolute inset-x-0 -top-12 h-[calc(100%+6rem)] w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#FDFBF7]/75 via-[#FDFBF7]/90 to-[#FDFBF7]" />
          </div>
          <div className="relative z-10">
            <p className="text-[11px] font-bold tracking-[0.38em] text-[#C9A86A]">THE SWEET SERENITY COLLECTION</p>
            <h1 className="mt-4 font-serif text-5xl text-[#2B2118] md:text-6xl">Shop Cakes</h1>
            <p className="mt-4 text-[#756858]">Exceptional cakes, handcrafted for life&apos;s finest celebrations.</p>
            <label className="mx-auto mt-8 flex max-w-2xl items-center gap-3 rounded-full border border-[#D9C39A] bg-white px-5 py-4 shadow-[0_12px_35px_rgba(92,67,35,.08)]">
              <Search size={20} className="text-[#C9A86A]" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search the collection..." className="w-full bg-transparent outline-none" />
            </label>
          </div>
        </motion.header>

        <div className="mt-7 flex flex-wrap justify-center gap-2">
          {filters.map((item) => <button key={item} type="button" onClick={() => setFilter(item)} className={`rounded-full border px-5 py-2 text-xs font-bold transition ${filter === item ? "border-[#2B2118] bg-[#2B2118] text-white" : "border-[#E3D2AE] bg-white text-[#756858] hover:border-[#C9A86A]"}`}>{item}</button>)}
        </div>

        {shown.length === 0 ? (
          <div className="mt-16 rounded-[28px] border border-[#E5D7BB] bg-white px-6 py-16 text-center shadow-sm">
            <p className="font-serif text-3xl">No cakes found for &apos;{search}&apos;</p>
            <button type="button" onClick={() => { setSearch(""); setFilter("All"); }} className="mt-6 rounded-full bg-[#2B2118] px-6 py-3 text-xs font-bold tracking-widest text-white">Clear Search</button>
          </div>
        ) : searching ? (
          <CakeGrid cakes={shown} openCake={openCake} addCake={addCake} />
        ) : filter === "All" ? (
          <div className="mt-12">
            <CakeGrid cakes={shown} openCake={openCake} addCake={addCake} />
          </div>
        ) : (
          <div className="mt-12 space-y-14">
            {categories.map((category) => {
              const categoryCakes = shown.filter((cake) => (cake.category || "Signature") === category);
              return categoryCakes.length ? <section key={category}><div className="mb-7 flex items-center gap-5"><h2 className="font-serif text-3xl">{category}</h2><div className="h-px flex-1 bg-[#E5D7BB]" /></div><CakeGrid cakes={categoryCakes} openCake={openCake} addCake={addCake} /></section> : null;
            })}
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2118]/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="relative max-h-[92vh] w-full max-w-4xl overflow-auto rounded-[28px] bg-white shadow-2xl">
            <button type="button" aria-label="Close" onClick={() => setSelected(null)} className="absolute right-4 top-4 z-10 rounded-full bg-white p-2 shadow"><X size={20} /></button>
            <div className="grid md:grid-cols-2">
              <img src={selected.image_url} alt={selected.name} onError={(event) => { const image = event.currentTarget; if (image.src.endsWith("/images/cakes/hero.jpg")) return; image.src = "/images/cakes/hero.jpg"; }} className="h-72 w-full object-cover md:h-full" />
              <div className="p-7 md:p-10">
                {selected.badge && <span className="rounded-full bg-[#FFF1CC] px-3 py-1 text-[10px] font-bold tracking-widest text-[#80601F]">{selected.badge.toUpperCase()}</span>}
                <p className="mt-5 text-[10px] font-bold tracking-[0.2em] text-[#C9A86A]">{(selected.category || "Signature").toUpperCase()}</p>
                <h2 className="mt-2 font-serif text-4xl">{selected.name}</h2>
                <p className="mt-4 leading-7 text-[#756858]">{selected.description}</p>
                <div className="mt-5 flex flex-wrap gap-2 text-xs">
                  {selected.flavours.map((flavour) => <span key={flavour} className="rounded-full bg-[#FFF8F0] px-3 py-1.5 text-[#756858]">{flavour}</span>)}
                </div>
                <dl className="mt-5 grid gap-2 text-sm">
                  <div className="flex justify-between gap-4"><dt className="font-bold">Sweetness</dt><dd className="text-right text-[#756858]">{selected.sweetness}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="font-bold">Cream & frosting</dt><dd className="text-right text-[#756858]">{selected.frosting}</dd></div>
                </dl>
                <strong className="mt-6 block text-2xl text-[#2B2118]">{selectedPrice === undefined ? "Enter a valid Kg amount" : `KSh ${selectedPrice.toLocaleString("en-KE")}`}</strong>
                {selected.slug === "cupcakes" ? (
                  <p className="mt-2 text-sm text-[#756858]">Sold per Box of 6</p>
                ) : (
                  <>
                    {effectiveKg !== undefined && <p className="mt-2 text-sm text-[#756858]">{kgPriceBreakdown(selected.price, effectiveKg)}</p>}
                    <fieldset className="mt-6">
                      <legend className="mb-3 text-sm font-bold">Select Kg</legend>
                      <div className="flex flex-wrap gap-2">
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
                    </fieldset>
                  </>
                )}
                <div className="mt-7 flex items-center gap-3"><span className="text-sm font-bold">Quantity</span><button type="button" onClick={() => setQuantity(Math.max(1, quantity - 1))} className="h-10 w-10 rounded-full border">−</button><span className="w-8 text-center font-bold">{quantity}</span><button type="button" onClick={() => setQuantity(quantity + 1)} className="h-10 w-10 rounded-full border">+</button></div>
                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  <button type="button" disabled={selected.slug !== "cupcakes" && effectiveKg === undefined} onClick={() => addCake(selected, quantity, effectiveKg ?? 1)} className="flex items-center justify-center gap-2 rounded-full bg-[#2B2118] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"><ShoppingBag size={18} />Add to Cart</button>
                  <Link to="/cart" onClick={(event) => { if (selected.slug !== "cupcakes" && effectiveKg === undefined) { event.preventDefault(); return; } addCake(selected, quantity, effectiveKg ?? 1); }} className={`rounded-full bg-[#C9A86A] px-5 py-3 text-center text-sm font-bold text-white ${selected.slug !== "cupcakes" && effectiveKg === undefined ? "pointer-events-none opacity-50" : ""}`}>Order Now</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function CakeGrid({ cakes, openCake, addCake }: { cakes: typeof CAKES; openCake: (cake: typeof CAKES[number]) => void; addCake: (cake: typeof CAKES[number], amount?: number) => void }) {
  return (
    <motion.div
      variants={gridVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-50px" }}
      className="mt-8 grid w-full grid-cols-1 content-start items-start gap-6 sm:grid-cols-2 lg:grid-cols-3"
    >
      {cakes.map((cake) => (
        <CakeCard key={cake.id} cake={cake} openCake={openCake} addCake={addCake} />
      ))}
    </motion.div>
  );
}

function CakeCard({
  cake,
  openCake,
  addCake,
}: {
  cake: (typeof CAKES)[number];
  openCake: (cake: (typeof CAKES)[number]) => void;
  addCake: (cake: (typeof CAKES)[number], amount?: number) => void;
}) {
  const [imageLoaded, setImageLoaded] = useState(false);

  return (
    <motion.article
      variants={cardVariants}
      whileHover={{
        y: -8,
        boxShadow: "0 25px 50px rgba(0,0,0,0.12), 0 0 22px rgba(201,168,106,0.24)",
        transition: { duration: 0.3 },
      }}
      className="group w-full min-w-0 self-start overflow-hidden rounded-[24px] border border-[#E5D7BB] bg-white shadow-[0_12px_40px_rgba(92,67,35,.08)]"
    >
      <button
        type="button"
        onClick={() => openCake(cake)}
        className="relative block aspect-[4/5] w-full shrink-0 overflow-hidden border-0 bg-[#FFF9F2] p-0"
      >
        {cake.badge && <span className={`absolute left-4 top-4 z-10 rounded-full px-3 py-1 text-[10px] font-bold tracking-wider ${cake.badge === "Luxury" ? "bg-[#2B2118] text-white" : "bg-[#C9A86A] text-white"}`}>{cake.badge}</span>}
        {!imageLoaded && <div aria-hidden="true" className="absolute inset-0 animate-pulse bg-gradient-to-r from-[#FFF9F2] via-[#F2E7D8] to-[#FFF9F2]" />}
        <motion.img
          src={cake.image_url}
          alt={cake.name}
          loading="lazy"
          onLoad={() => setImageLoaded(true)}
          onError={(event) => {
            const image = event.currentTarget;
            if (!image.src.endsWith("/images/cakes/hero.jpg")) image.src = "/images/cakes/hero.jpg";
          }}
          whileHover={{ scale: 1.08 }}
          transition={{ duration: 0.6 }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${imageLoaded ? "opacity-100" : "opacity-0"}`}
        />
      </button>
      <div className="flex flex-col gap-2 p-4">
        <p className="text-[10px] font-bold leading-4 tracking-widest text-[#C9A227]">{(cake.category || "Signature").toUpperCase()}</p>
        <button type="button" onClick={() => openCake(cake)} className="text-left font-serif text-2xl leading-7">{cake.name}</button>
        <p className="line-clamp-3 text-sm leading-6 text-[#756858]">{cake.description}</p>
        {cake.flavours.length > 0 && <p className="text-xs font-bold text-[#9A8060]">{cake.flavours.join(" · ")}</p>}
        <strong className="block text-lg text-[#C9A227]">KSh {cake.price.toLocaleString("en-KE")} {cake.slug === "cupcakes" ? "per Box" : "per Kg"}</strong>
        <div className="mt-3 grid w-full grid-cols-2 gap-3">
          <button type="button" onClick={() => addCake(cake)} className="min-w-0 rounded-full bg-[#2B2118] px-3 py-3 text-xs font-bold text-white">Add to Cart</button>
          <Link to="/cart" onClick={() => addCake(cake)} className="min-w-0 rounded-full bg-[#C9A227] px-3 py-3 text-center text-xs font-bold text-white">Order Now</Link>
        </div>
      </div>
    </motion.article>
  );
}
