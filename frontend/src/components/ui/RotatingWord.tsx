import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/* Cycles through a list of words in place: the current one slides out, the
   next slides in. Used for the city in the hero headline. */

type RotatingWordProps = {
  words: string[];
  intervalMs?: number;
  className?: string;
};

export function RotatingWord({ words, intervalMs = 2400, className = "" }: RotatingWordProps) {
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce || words.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % words.length), intervalMs);
    return () => clearInterval(timer);
  }, [words.length, intervalMs, reduce]);

  const word = words[index] ?? words[0] ?? "";

  return (
    /* Every word sits invisibly in the same grid cell, so the box is always as
       wide as the longest one and the headline never reflows between words. */
    <span className={`inline-grid justify-items-center ${className}`}>
      {words.map((w) => (
        <span key={w} aria-hidden="true" className="invisible col-start-1 row-start-1">
          {w}
        </span>
      ))}

      {/* mode="wait": the old word leaves before the new one enters.
          No blur filter: a filter clips to the word's box, and Arabic letters
          reach beyond it, which cut the word during the first frames. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={word}
          className="col-start-1 row-start-1"
          initial={{ y: "0.4em", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-0.4em", opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          {word}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
