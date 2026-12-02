import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

const FIRST_PHRASE = "Every Celebration";
const SECOND_PHRASE = " Deserves A Beautiful";
const LAST_WORD = " Cake";
const HEADLINE = `${FIRST_PHRASE}${SECOND_PHRASE}${LAST_WORD}`;

function useTypewriter(text: string) {
  const prefersReducedMotion = useReducedMotion();
  const [isMounted, setIsMounted] = useState(false);
  const [visibleCharacters, setVisibleCharacters] = useState(0);
  const [isTyping, setIsTyping] = useState(true);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      setVisibleCharacters(text.length);
      setIsTyping(true);
      return;
    }

    const timer = window.setTimeout(() => {
      if (isTyping) {
        if (visibleCharacters < text.length) {
          setVisibleCharacters((current) => Math.min(current + 1, text.length));
        } else {
          setIsTyping(false);
        }
      } else if (visibleCharacters > 0) {
        setVisibleCharacters((current) => Math.max(current - 1, 0));
      } else {
        setIsTyping(true);
      }
    }, isTyping
      ? visibleCharacters < text.length ? 70 : 2500
      : visibleCharacters > 0 ? 35 : 600);

    return () => window.clearTimeout(timer);
  }, [isTyping, prefersReducedMotion, text, visibleCharacters]);

  return {
    typedText: text.slice(0, visibleCharacters),
    prefersReducedMotion: isMounted && prefersReducedMotion === true,
  };
}

export function TypewriterHero() {
  const { typedText, prefersReducedMotion } = useTypewriter(HEADLINE);
  const firstPhrase = typedText.slice(0, FIRST_PHRASE.length);
  const secondPhrase = typedText.slice(FIRST_PHRASE.length, FIRST_PHRASE.length + SECOND_PHRASE.length);
  const lastWord = typedText.slice(FIRST_PHRASE.length + SECOND_PHRASE.length);
  const cakeComplete = lastWord === LAST_WORD;

  return (
    <h1
      aria-label={HEADLINE}
      className="mt-6 min-h-[4.5em] font-serif text-[38px] font-semibold leading-[1.12] sm:min-h-[3.5em] sm:text-[52px] md:min-h-[3.4em] md:text-[64px]"
      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
    >
      <span aria-hidden="true">
        {firstPhrase && <span className="rounded-sm bg-[#FFF9F2]/95 px-1 font-bold text-[#2B1A12]">{firstPhrase}</span>}
        {secondPhrase && (
          <motion.span
            className="bg-clip-text text-transparent"
            style={{
              backgroundImage: "linear-gradient(90deg, #C89B6A 0%, #E8C47A 50%, #B7791F 100%)",
              backgroundSize: "200% 100%",
              backgroundPosition: "0% 50%",
              WebkitBackgroundClip: "text",
            }}
            animate={prefersReducedMotion ? undefined : { backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"] }}
            transition={prefersReducedMotion ? undefined : { duration: 5, repeat: Infinity, ease: "linear" }}
          >
            {secondPhrase}
          </motion.span>
        )}
        {lastWord && <span className="font-bold text-[#D63384]">{lastWord}</span>}
        <AnimatePresence initial={false}>
          {cakeComplete && (
            prefersReducedMotion ? (
              <span key="cake-sparkle" className="ml-1 align-super text-[0.62em]">✨</span>
            ) : (
              <motion.span
                key="cake-sparkle"
                initial={{ opacity: 0, scale: 0, rotate: -25, y: 8 }}
                animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
                exit={{ opacity: 0, scale: 0 }}
                transition={{ type: "spring", stiffness: 520, damping: 18 }}
                className="ml-1 inline-block align-super text-[0.62em]"
              >
                ✨
              </motion.span>
            )
          )}
        </AnimatePresence>
        {!prefersReducedMotion && <span aria-hidden="true" className="typewriter-cursor" />}
      </span>
    </h1>
  );
}
