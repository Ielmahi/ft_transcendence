import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Icon } from "../ui/Icon";

/* The questions people ask before booking, one white card each. One answer
   open at a time (the first one to start with), a plus that turns into a
   minus. Real buttons with aria-expanded, so keyboards and screen readers
   know what each one does. */

/* Things the guarantees above the page don't already say. */
const QUESTIONS = ["pay", "duration", "rebook", "pros", "cities", "languages"] as const;

export function Faq() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(QUESTIONS[0]);

  return (
    <ul className="space-y-3">
      {QUESTIONS.map((key) => {
        const isOpen = open === key;
        return (
          <li key={key} className="rounded-card border border-line bg-surface">
            <button
              type="button"
              id={`faq-${key}`}
              aria-expanded={isOpen}
              aria-controls={`faq-${key}-answer`}
              onClick={() => setOpen(isOpen ? null : key)}
              className="flex w-full items-center justify-between gap-4 rounded-card px-6 py-5 text-start text-lg font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
            >
              {t(`landing.faq.${key}.q`)}
              <span
                aria-hidden="true"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                  isOpen ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-600"
                }`}
              >
                <Icon name={isOpen ? "minus" : "plus"} className="h-4 w-4" />
              </span>
            </button>
            {isOpen && (
              <p
                id={`faq-${key}-answer`}
                role="region"
                aria-labelledby={`faq-${key}`}
                className="px-6 pb-6 text-muted"
              >
                {t(`landing.faq.${key}.a`)}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
