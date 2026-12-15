import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, CreditCard, PackageCheck, Palette, ShoppingBag, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CAKES } from "../data/cakes";
import { TypewriterHero } from "../components/TypewriterHero";

export const Route = createFileRoute("/")({ component: Home });

const TESTIMONIALS = [
  {
    name: "Achieng O.",
    quote:
      "The cake was beautifully made, and ordering for our celebration felt easy from start to finish.",
  },
  {
    name: "Wanjala M.",
    quote:
      "Every detail looked thoughtful. Our cake became one of the highlights of the celebration.",
  },
  {
    name: "Odhiambo P.",
    quote:
      "From the first conversation to collection, the service felt warm, professional, and dependable.",
  },
];

function Home() {
  const [start, setStart] = useState(0);
  const [fade, setFade] = useState(false);
  const transitionTimer = useRef<number | null>(null);
  const [direction, setDirection] = useState(1);
  const [testimonialIndex, setTestimonialIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  const locationHash = useRouterState({ select: (state) => state.location.hash });

  useEffect(() => {
    if (!locationHash) return;
    const timer = window.setTimeout(() => {
      document.getElementById(locationHash)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [locationHash]);

  const move = (direction: number) => {
    if (fade) return;
    setFade(true);
    setDirection(direction > 0 ? 1 : -1);
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
    transitionTimer.current = window.setTimeout(() => {
      setStart((current) => ((current + direction + CAKES.length) % CAKES.length));
      setFade(false);
    }, 380);
  };

  const showPage = (page: number) => {
    const nextStart = page * 3;
    if (nextStart === start || fade) return;
    setFade(true);
    setDirection(nextStart > start ? 1 : -1);
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
    transitionTimer.current = window.setTimeout(() => {
      setStart(nextStart % CAKES.length);
      setFade(false);
    }, 380);
  };

  const featured = [0, 1, 2]
    .map((offset) => CAKES[(start + offset) % CAKES.length])
    .filter((cake): cake is (typeof CAKES)[number] => cake !== undefined);

  return (
    <main className="bg-[#FFF8F0] text-[#2B2118]">
      <section className="relative min-h-[620px] overflow-hidden bg-[#2B2118] sm:min-h-[680px]">
        <motion.div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(43,33,24,.96)_0%,rgba(43,33,24,.78)_48%,rgba(43,33,24,.22)_100%),url('https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=1600')] bg-cover bg-[center_35%] sm:bg-center"
          initial={reduceMotion ? false : { scale: 1.045, opacity: 0.8 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: reduceMotion ? 0 : 1.2, ease: [0.22, 0.61, 0.36, 1] }}
        />
        <div className="relative mx-auto flex min-h-[620px] max-w-[1200px] items-center px-5 py-16 sm:min-h-[680px] sm:px-8 lg:px-6 lg:py-20">
          <motion.div
            className="max-w-2xl text-white"
            initial={reduceMotion ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.75, delay: reduceMotion ? 0 : 0.12, ease: [0.22, 0.61, 0.36, 1] }}
          >
            <p className="text-xs font-bold tracking-[0.38em] text-[#D8B875]">SWEET SERENITY • GEM, SIAYA COUNTY, KENYA</p>
            <TypewriterHero />
            <p className="mt-6 max-w-xl text-lg leading-8 text-white/75">Handcrafted with artistry, made fresh, and finished to make every moment unforgettable.</p>
            <div className="mt-9 flex flex-wrap gap-4">
              <Link to="/shop" className="rounded-full bg-[#C9A86A] px-7 py-4 text-xs font-bold tracking-[0.16em] text-[#2B2118] transition duration-300 hover:-translate-y-1 hover:bg-[#D8B875] hover:shadow-[0_12px_30px_rgba(201,168,106,.25)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D8B875]">Shop the Collection</Link>
              <Link to="/custom" className="rounded-full border border-white/50 px-7 py-4 text-xs font-bold tracking-[0.16em] text-white transition duration-300 hover:-translate-y-1 hover:border-[#D8B875] hover:text-[#D8B875] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D8B875]">Create Bespoke Cake</Link>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-4 py-20">
        <div className="flex items-end justify-between gap-5">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: reduceMotion ? 0 : 0.6, ease: [0.22, 0.61, 0.36, 1] }}
          ><p className="text-[11px] font-bold tracking-[0.32em] text-[#C9A86A]">sweetserenity FAVOURITES</p><h2 className="mt-3 font-serif text-4xl md:text-5xl">Featured Cakes</h2><p className="mt-3 text-[#756858]">Handcrafted daily at Sweet Serenity, GEM, Siaya County, Kenya</p></motion.div>
          <div className="hidden gap-2 sm:flex"><button type="button" aria-label="Previous cakes" onClick={() => move(-3)} className="rounded-full border border-[#D9C39A] bg-white p-3"><ChevronLeft /></button><button type="button" aria-label="Next cakes" onClick={() => move(3)} className="rounded-full border border-[#D9C39A] bg-white p-3"><ChevronRight /></button></div>
        </div>
        <div className={`mt-9 grid gap-7 will-change-transform transition-[opacity,transform] duration-[850ms] ease-[cubic-bezier(.22,.61,.36,1)] md:grid-cols-3 ${fade ? direction > 0 ? "-translate-x-3 scale-[0.992] opacity-0" : "translate-x-3 scale-[0.992] opacity-0" : "translate-x-0 scale-100 opacity-100"}`}>
          {featured.map((cake, index) => (
            <motion.article
              key={cake.id}
              initial={reduceMotion ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : index * 0.1, ease: [0.22, 0.61, 0.36, 1] }}
              whileHover={reduceMotion ? undefined : { y: -7 }}
              className="group overflow-hidden rounded-[24px] border border-[#E5D7BB] bg-white shadow-[0_14px_45px_rgba(92,67,35,.08)] transition-shadow duration-300 hover:shadow-[0_24px_60px_rgba(92,67,35,.16)]"
            >
              <div className="relative overflow-hidden"><img src={cake.image_url} alt={cake.name} loading="lazy" decoding="async" onError={(event) => { const image = event.currentTarget; if (image.src.endsWith("/images/cakes/hero.jpg")) return; image.src = "/images/cakes/hero.jpg"; }} className="h-[280px] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 sm:h-[320px] md:h-[280px]" />{cake.badge && <span className={`absolute left-4 top-4 rounded-full px-3 py-1 text-[10px] font-bold ${cake.badge === "Luxury" ? "bg-[#2B2118] text-white" : "bg-[#C9A86A] text-white"}`}>{cake.badge}</span>}</div>
              <div className="p-6"><p className="text-[10px] font-bold tracking-[0.2em] text-[#C9A86A]">{cake.category.toUpperCase()}</p><h3 className="mt-2 font-serif text-2xl">{cake.name}</h3><p className="mt-2 min-h-12 text-sm leading-6 text-[#756858]">{cake.description}</p><strong className="mt-4 block text-lg">KSh {cake.price.toLocaleString("en-KE")}</strong><div className="mt-5 grid grid-cols-3 gap-2"><Link to="/product/$slug" params={{ slug: cake.slug }} className="rounded-full border border-[#D9C39A] px-2 py-3 text-center text-xs font-bold">View Details</Link><Link to="/product/$slug" params={{ slug: cake.slug }} className="rounded-full bg-[#C9A86A] px-2 py-3 text-center text-xs font-bold text-white">Order Now</Link><Link to="/product/$slug" params={{ slug: cake.slug }} className="rounded-full bg-[#2B2118] px-2 py-3 text-center text-xs font-bold text-white">Add</Link></div></div>
            </motion.article>
          ))}
        </div>
        <div className="mt-7 flex justify-center gap-2">{[0, 1, 2, 3].map((page) => <button key={page} aria-label={`Show cake collection ${page + 1}`} type="button" onClick={() => showPage(page)} className={`h-2 rounded-full transition-all duration-500 ${Math.floor(start / 3) === page ? "w-8 bg-[#C9A86A]" : "w-2 bg-[#D9C39A]"}`} />)}</div>
      </section>

      <section id="how-it-works" className="scroll-mt-28 border-y border-[#E5D7BB] bg-[#FFFDF9] py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: reduceMotion ? 0 : 0.6, ease: [0.22, 0.61, 0.36, 1] }}
          >
            <p className="text-[11px] font-bold tracking-[0.32em] text-[#C9A86A]">HOW IT WORKS</p>
            <h2 className="mt-3 font-serif text-4xl md:text-5xl">Your celebration, made simple</h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#756858] md:text-base">
              From choosing a signature cake to confirming your order, every step is clear and thoughtfully handled.
            </p>
          </motion.div>

          <div className="relative mt-12 grid gap-5 md:grid-cols-4">
            <div className="absolute left-[12.5%] right-[12.5%] top-10 hidden border-t border-dashed border-[#D9C39A] md:block" />
            {[
              {
                number: "01",
                title: "Explore Cakes",
                text: "Browse our collection and choose the cake that suits your celebration.",
                icon: ShoppingBag,
                link: "/shop",
                label: "Shop collection",
              },
              {
                number: "02",
                title: "Personalise",
                text: "Select a size and flavour, or submit a bespoke design brief.",
                icon: Palette,
                link: "/custom",
                label: "Customise your cake",
              },
              {
                number: "03",
                title: "Secure Checkout",
                text: "Review your details and complete payment through M-Pesa.",
                icon: CreditCard,
                link: "/cart",
                label: "View your cart",
              },
              {
                number: "04",
                title: "Confirmation",
                text: "Receive updates while we prepare your cake for delivery or collection.",
                icon: PackageCheck,
                link: "/account",
                label: "Track your orders",
              },
            ].map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.article
                  key={step.number}
                  initial={reduceMotion ? false : { opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : index * 0.1, ease: [0.22, 0.61, 0.36, 1] }}
                  whileHover={reduceMotion ? undefined : { y: -6 }}
                  className="relative rounded-[24px] border border-[#E5D7BB] bg-white p-6 text-center shadow-[0_14px_45px_rgba(92,67,35,.07)] transition-shadow duration-300 hover:shadow-[0_24px_55px_rgba(92,67,35,.13)]"
                >
                  <div className="relative z-10 mx-auto grid h-20 w-20 place-items-center rounded-full border border-[#D8B875] bg-[#FFF8E9] text-[#9A7333]">
                    <Icon size={30} strokeWidth={1.6} />
                    <span className="absolute -right-1 -top-1 grid h-7 w-7 place-items-center rounded-full bg-[#C9A86A] text-[9px] font-bold text-white">
                      {step.number}
                    </span>
                  </div>
                  <h3 className="mt-5 font-serif text-2xl">{step.title}</h3>
                  <p className="mt-3 min-h-[72px] text-sm leading-6 text-[#756858]">{step.text}</p>
                  <Link
                    to={step.link}
                    className="mt-4 inline-flex text-xs font-bold tracking-[0.12em] text-[#80601F] underline decoration-[#C9A86A] underline-offset-4"
                  >
                    {step.label}
                  </Link>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-28 bg-white py-20"><div className="mx-auto max-w-[1200px] px-4"><motion.div
        className="mb-12 text-center"
        initial={reduceMotion ? false : { opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: reduceMotion ? 0 : 0.6, ease: [0.22, 0.61, 0.36, 1] }}
      ><p className="text-[11px] font-bold tracking-[0.32em] text-[#C9A86A]">ABOUT SWEET SERENITY</p><h2 className="mt-3 font-serif text-4xl md:text-5xl">Baked with Heart, Served with Elegance</h2><p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#756858] md:text-base">Sweet Serenity creates beautifully handcrafted cakes for weddings, birthdays and every celebration worth remembering.</p></motion.div><div className="grid gap-6 md:grid-cols-3">{[
        ["Freshly Created", "Every cake is prepared fresh for its celebration."],
        ["SweetSerenity Craft", "Refined finishes, considered details and timeless presentation."],
        ["Personal Service", "Attentive guidance from your first idea to collection."],
      ].map(([title, text], index) => <motion.div
        key={title}
        initial={reduceMotion ? false : { opacity: 0, y: 22 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : index * 0.1, ease: [0.22, 0.61, 0.36, 1] }}
        whileHover={reduceMotion ? undefined : { y: -5 }}
        className="rounded-[22px] border border-[#E5D7BB] bg-[#FFFDF9] p-7 transition-shadow duration-300 hover:shadow-[0_18px_40px_rgba(92,67,35,.1)]"
      ><Sparkles className="text-[#C9A86A]" /><h3 className="mt-4 font-serif text-2xl">{title}</h3><p className="mt-2 text-sm leading-6 text-[#756858]">{text}</p></motion.div>)}</div></div></section>

      <section id="testimonials" className="relative scroll-mt-28 overflow-hidden bg-[#2B2118] px-4 py-24 text-white">
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-[#C9A86A]/30"
          animate={reduceMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 36, repeat: Infinity, ease: "linear" }}
        />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-36 -left-24 h-96 w-96 rounded-full border border-[#C9A86A]/20"
          animate={reduceMotion ? undefined : { rotate: -360 }}
          transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
        />
        <div className="relative mx-auto max-w-[1000px]">
          <div className="text-center">
            <p className="text-[11px] font-bold tracking-[0.32em] text-[#D8B875]">KIND WORDS, SWEET MOMENTS</p>
            <h2 className="mt-3 font-serif text-4xl md:text-5xl">A little love from our community</h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/70">
              Thoughtful details and handcrafted cakes for celebrations worth remembering.
            </p>
            <p className="mt-4 inline-flex rounded-full border border-[#D8B875]/40 bg-white/5 px-4 py-2 text-xs text-[#F4E5C5]">
              Sample testimonials — replace with verified customer reviews before publishing.
            </p>
          </div>

          <div className="mx-auto mt-12 max-w-3xl">
            <div className="relative min-h-[300px] overflow-hidden rounded-[30px] border border-[#D8B875]/35 bg-[#FFF9F0] p-7 text-[#2B2118] shadow-[0_30px_90px_rgba(0,0,0,.28)] sm:min-h-[280px] sm:p-12">
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#D8B875]/20 blur-2xl"
                animate={reduceMotion ? undefined : { scale: [1, 1.25, 1], opacity: [0.5, 0.9, 0.5] }}
                transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
              />
              <AnimatePresence mode="wait" initial={false}>
                <motion.article
                  key={testimonialIndex}
                  initial={reduceMotion ? false : { opacity: 0, y: 32, rotateX: -12, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -24, rotateX: 10, scale: 0.97 }}
                  transition={{ duration: reduceMotion ? 0 : 0.65, ease: [0.22, 0.61, 0.36, 1] }}
                  className="relative flex min-h-[245px] flex-col items-center justify-center text-center sm:min-h-[180px]"
                >
                  <span className="font-serif text-6xl leading-none text-[#C9A86A]" aria-hidden="true">“</span>
                  <blockquote className="mt-2 max-w-2xl font-serif text-2xl leading-relaxed sm:text-3xl">
                    {TESTIMONIALS[testimonialIndex]?.quote}
                  </blockquote>
                  <p className="mt-6 text-sm font-bold tracking-wide text-[#8A642F]">
                    {TESTIMONIALS[testimonialIndex]?.name}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold tracking-[0.22em] text-[#9A8060]">
                    SAMPLE CUSTOMER
                  </p>
                </motion.article>
              </AnimatePresence>
            </div>

            <div className="mt-7 flex items-center justify-center gap-5">
              <button
                type="button"
                aria-label="Previous testimonial"
                onClick={() => setTestimonialIndex((index) => (index + TESTIMONIALS.length - 1) % TESTIMONIALS.length)}
                className="rounded-full border border-white/25 p-3 text-white transition-colors hover:border-[#D8B875] hover:text-[#D8B875]"
              >
                <ChevronLeft size={18} />
              </button>
              <div className="flex items-center gap-2" aria-label="Choose testimonial">
                {TESTIMONIALS.map((testimonial, index) => (
                  <button
                    key={testimonial.name}
                    type="button"
                    aria-label={`Show testimonial ${index + 1}`}
                    aria-current={testimonialIndex === index ? "true" : undefined}
                    onClick={() => setTestimonialIndex(index)}
                    className={`h-2.5 rounded-full transition-all duration-500 ${testimonialIndex === index ? "w-8 bg-[#D8B875]" : "w-2.5 bg-white/40 hover:bg-white/70"}`}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="Next testimonial"
                onClick={() => setTestimonialIndex((index) => (index + 1) % TESTIMONIALS.length)}
                className="rounded-full border border-white/25 p-3 text-white transition-colors hover:border-[#D8B875] hover:text-[#D8B875]"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
