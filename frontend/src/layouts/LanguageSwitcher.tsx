import { useTranslation } from "react-i18next";
import { LOCALES, type Locale } from "../i18n";

/* FR · AR · EN. Used in the header and on the login pages. Each button carries
   its own lang, so a screen reader says "AR" with the right voice. */
export function LanguageSwitcher() {
  const { i18n } = useTranslation();

  return (
    <div className="flex items-center gap-2 text-sm">
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-current={i18n.language === locale ? "true" : undefined}
          onClick={() => i18n.changeLanguage(locale as Locale)}
          className={
            i18n.language === locale
              ? "font-medium text-ink underline underline-offset-4"
              : "text-muted hover:text-ink"
          }
        >
          {locale.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
