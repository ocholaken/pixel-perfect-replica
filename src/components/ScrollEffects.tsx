import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import { ArrowUp } from "lucide-react";
import Lenis from "lenis";

export function ScrollEffects() {
  const lenisRef = useRef<Lenis | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    let isVisible = false;
    const updateVisibility = () => {
      const nextVisibility = window.scrollY > 600;
      if (nextVisibility !== isVisible) {
        isVisible = nextVisibility;
        setShowScrollTop(nextVisibility);
      }
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      updateVisibility();
      window.addEventListener("scroll", updateVisibility, { passive: true });

      return () => {
        window.removeEventListener("scroll", updateVisibility);
      };
    }

    const lenis = new Lenis({
      lerp: 0.075,
      duration: 1.05,
      smoothWheel: true,
      smoothTouch: false,
      wheelMultiplier: 0.9,
      autoRaf: true,
    });
    lenisRef.current = lenis;

    const handleAnchorClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!anchor) return;
      const hash = anchor.getAttribute("href");
      if (!hash || hash === "#") return;
      const section = document.querySelector(hash);
      if (!section) return;
      event.preventDefault();
      lenis.scrollTo(section, { offset: -88, duration: 1 });
      window.history.replaceState(null, "", hash);
    };

    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    document.addEventListener("click", handleAnchorClick);

    return () => {
      window.removeEventListener("scroll", updateVisibility);
      document.removeEventListener("click", handleAnchorClick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollToTop = () => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { duration: 0.9 });
      return;
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[60] h-[3px] w-full origin-left bg-gradient-to-r from-[#C89B6A] to-[#B7791F]"
        style={{ scaleX: progress }}
      />
      <motion.button
        type="button"
        aria-label="Scroll to top"
        initial={false}
        animate={{
          opacity: showScrollTop ? 1 : 0,
          scale: showScrollTop ? 1 : 0.85,
        }}
        transition={{ duration: 0.2 }}
        style={{ pointerEvents: showScrollTop ? "auto" : "none" }}
        onClick={scrollToTop}
        className="fixed bottom-6 left-6 z-[55] grid h-12 w-12 place-items-center rounded-full bg-[#C9A86A] text-white shadow-[0_8px_24px_rgba(201,168,106,0.4)] transition-colors hover:bg-[#B7791F]"
      >
        <ArrowUp size={20} aria-hidden="true" />
      </motion.button>
    </>
  );
}
