import { useTranslation } from "react-i18next";
import { LOCALES, type Locale } from "../i18n";
import { useChangeLanguage } from "../lib/hooks/useChangeLanguage";

/* FR · AR · EN. Used in the header and on the login pages. Each button carries
   its own lang, so a screen reader says "AR" with the right voice.
   Logged in, the choice is also saved on the account; a failed save is
   silent here, the language already changed on this screen. */
export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const changeLanguage = useChangeLanguage();

  return (
    <div className="flex items-center gap-2 text-sm">
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-current={i18n.language === locale ? "true" : undefined}
          onClick={() => changeLanguage(locale as Locale).catch(() => {})}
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
