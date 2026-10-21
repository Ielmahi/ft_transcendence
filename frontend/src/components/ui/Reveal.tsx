import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/* Fades and slides its content up the first time it scrolls into view.
   With "reduce motion" enabled in the system, it renders still. */

type RevealProps = {
  children: ReactNode;
  delay?: number;
  className?: string;
};

export function Reveal({ children, delay = 0, className }: RevealProps) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      /* once: it animates the first time only, not every scroll back. It
         starts as soon as a sliver is on screen: waiting longer left blocks
         that were already in view looking empty. */
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
