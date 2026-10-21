import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Icon } from "../components/ui/Icon";
import { LOCALES, type Locale } from "../i18n";
import { useChangeLanguage } from "../lib/hooks/useChangeLanguage";

/* The language picker: a globe button showing the current language, opening
   a short list where each language is written in itself (Français, العربية,
   English), so a visitor finds theirs even when they can't read the page.
   Each entry carries its own lang, so a screen reader uses the right voice.
   Logged in, the choice is also saved on the account; a failed save is
   silent here, the language already changed on this screen.
   A disclosure (button + panel), like the user menu. */

const NATIVE_NAMES: Record<Locale, string> = {
  fr: "Français",
  ar: "العربية",
  en: "English",
};

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const changeLanguage = useChangeLanguage();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const current = (LOCALES as readonly string[]).includes(i18n.language) ? (i18n.language as Locale) : "fr";

  /* Closes on a click outside or on Escape. */
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function pick(locale: Locale) {
    setOpen(false);
    changeLanguage(locale).catch(() => {});
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-1.5 rounded-field px-2 text-sm text-muted hover:bg-sand hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 group-data-[hero=true]/header:text-white group-data-[hero=true]/header:hover:bg-white/10 group-data-[hero=true]/header:hover:text-white"
      >
        <Icon name="globe" className="h-4 w-4" />
        <span className="font-medium uppercase">{current}</span>
        <span className="sr-only">{t("nav.language")}</span>
        <Icon name="chevronDown" className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul
          id={panelId}
          className="fixed inset-x-4 top-[4.25rem] z-50 sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-44 rounded-card border border-line bg-surface p-1.5 shadow-lg"
        >
          {LOCALES.map((locale) => (
            <li key={locale}>
              <button
                type="button"
                lang={locale}
                aria-current={current === locale ? "true" : undefined}
                onClick={() => pick(locale)}
                className="flex w-full items-center justify-between rounded-field px-3 py-2 text-start text-sm hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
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
