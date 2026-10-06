import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Avatar } from "../ui/Avatar";
import { Icon } from "../ui/Icon";

/* Small pieces of the product floating around the hero headline. They show
   what the app does without a single photo. Decorative: hidden from screen
   readers, and not shown below 1280px, where they would cover the headline. */

type ChipProps = {
  children: ReactNode;
  className: string;
  delay: number;
  duration: number;
};

function Chip({ children, className, delay, duration }: ChipProps) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className={`absolute flex items-center gap-2.5 rounded-2xl border border-line bg-surface/90 px-3.5 py-2.5 text-sm shadow-lg shadow-ink/5 backdrop-blur ${className}`}
      initial={{ opacity: 0, scale: 0.9 }}
      /* Appear once, then bob up and down forever, each chip on its own rhythm
         so they never move in step. */
      animate={
        reduce
          ? { opacity: 1, scale: 1 }
          : { opacity: 1, scale: 1, y: [0, -10, 0] }
      }
      transition={{
        opacity: { duration: 0.5, delay },
        scale: { duration: 0.5, delay },
        y: { duration, delay, repeat: Infinity, ease: "easeInOut" },
      }}
    >
      {children}
    </motion.div>
  );
}

export function FloatingChips() {
  const { t } = useTranslation();

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden xl:block">
      <Chip className="start-[5%] top-[20%]" delay={0.6} duration={5}>
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <Icon name="check" className="h-4 w-4" />
        </span>
        <span className="font-medium">{t("landing.chips.accepted")}</span>
      </Chip>

      <Chip className="end-[6%] top-[16%]" delay={0.8} duration={6}>
        <Avatar name="Fatima Zahra" size="sm" />
        <span>
          <span className="flex items-center gap-1 font-medium">
            <Icon name="star" className="h-3.5 w-3.5 text-star" />
            4.9
          </span>
          <span className="text-xs text-muted">Fatima Z.</span>
        </span>
      </Chip>

      <Chip className="start-[9%] bottom-[22%]" delay={1} duration={6.5}>
        <Icon name="calendar" className="h-5 w-5 text-brand-600" />
        <span className="font-medium">{t("landing.chips.schedule")}</span>
      </Chip>

      <Chip className="end-[8%] bottom-[26%]" delay={1.2} duration={5.5}>
        <span className="relative">
          <Icon name="chat" className="h-5 w-5 text-brand-600" />
          <span className="absolute -end-0.5 -top-0.5 h-2 w-2 rounded-full bg-brand-500" />
        </span>
        <span>
          <span className="block text-xs text-muted">{t("landing.chips.messageFrom")}</span>
          <span className="font-medium">{t("landing.chips.message")}</span>
        </span>
      </Chip>
    </div>
  );
}
