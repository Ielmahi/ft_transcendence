import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Icon } from "../components/ui/Icon";
import { LOCALES, type Locale } from "../i18n";
import { useChangeLanguage } from "../lib/hooks/useChangeLanguage";
import { useDismiss } from "../lib/hooks/useDismiss";

export const NATIVE_NAMES: Record<Locale, string> = {
  fr: "Français",
  ar: "العربية",
  en: "English",
};

export function LanguageSwitcher({ compact = false, up = false }: { compact?: boolean; up?: boolean }) {
  const { t, i18n } = useTranslation();
  const changeLanguage = useChangeLanguage();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = (LOCALES as readonly string[]).includes(i18n.language) ? (i18n.language as Locale) : "fr";

  useDismiss(open, () => setOpen(false), [ref], trigger);

  function pick(locale: Locale) {
    setOpen(false);
    changeLanguage(locale).catch(() => {});
  }

  return (
    <div ref={ref} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-field px-2.5 text-sm text-muted hover:bg-sand hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-focus group-data-[hero=true]/header:text-white/85 group-data-[hero=true]/header:hover:bg-white/10 group-data-[hero=true]/header:hover:text-white"
      >
        <Icon name="globe" className="h-4 w-4" />
        <span className={`font-medium uppercase ${compact ? "hidden sm:inline" : ""}`}>{current}</span>
        <span className="sr-only">{t("nav.language")}</span>
        <Icon
          name="chevronDown"
          className={`h-3.5 w-3.5 transition-transform ${compact ? "hidden sm:block" : ""} ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <ul
          id={panelId}
          className={`absolute z-50 w-44 rounded-card border border-line bg-surface p-1.5 shadow-lift ${up ? "bottom-full start-0 mb-2" : "end-0 top-full mt-2"}`}
        >
          {LOCALES.map((locale) => (
            <li key={locale}>
              <button
                type="button"
                lang={locale}
                aria-current={current === locale ? "true" : undefined}
                onClick={() => pick(locale)}
                className="flex w-full items-center justify-between rounded-field px-3 py-2 text-start text-sm hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {NATIVE_NAMES[locale]}
                {current === locale && <Icon name="check" className="h-4 w-4 text-brand-600" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
