import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./locales/ar/common.json";
import arLegal from "./locales/ar/legal.json";
import en from "./locales/en/common.json";
import enLegal from "./locales/en/legal.json";
import fr from "./locales/fr/common.json";
import frLegal from "./locales/fr/legal.json";

export const LOCALES = ["fr", "ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];

const RTL_LOCALES: Locale[] = ["ar"];
const STORAGE_KEY = "m3allem.locale";

function isLocale(value: string | null): value is Locale {
  return value !== null && (LOCALES as readonly string[]).includes(value);
}

/* Saved choice, then browser language, then French. localStorage throws in
   some private windows, so every access is guarded. */
function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    /* storage unavailable */
  }

  const browser = navigator.language.slice(0, 2);
  return isLocale(browser) ? browser : "fr";
}

/* Sets the two attributes the browser needs: the language for screen readers
   and hyphenation, and the direction that mirrors the whole layout. */
export function applyLocale(locale: Locale): void {
  document.documentElement.lang = locale;
  document.documentElement.dir = RTL_LOCALES.includes(locale) ? "rtl" : "ltr";

  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* storage unavailable: the choice will not survive a reload */
  }
}

/* Not awaited: the translations are bundled, so init finishes synchronously
   and the first render already has them. */
i18next.use(initReactI18next).init({
  resources: {
    fr: { common: fr, legal: frLegal },
    ar: { common: ar, legal: arLegal },
    en: { common: en, legal: enLegal },
  },
  lng: initialLocale(),
  fallbackLng: "fr",
  defaultNS: "common",
  interpolation: { escapeValue: false },
});

applyLocale(i18next.language as Locale);

i18next.on("languageChanged", (next) => applyLocale(next as Locale));

export default i18next;
