import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { LanguageSwitcher } from "../../layouts/LanguageSwitcher";
import { BookingPreview } from "../ui/BookingPreview";
import { Icon } from "../ui/Icon";
import { Logo } from "../ui/Logo";
import { Reveal } from "../ui/Reveal";

export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="grid min-h-dvh bg-ground lg:grid-cols-2">
      <AuthPanel />

      <div className="flex min-h-dvh flex-col px-4 py-5 sm:px-10">
        <div className="flex items-center gap-2">
          <Link
            to="/"
            aria-label={t("brand")}
            className="rounded-field focus:outline-none focus-visible:ring-2 focus-visible:ring-focus lg:hidden"
          >
            <Logo />
          </Link>
          <div className="ms-auto flex items-center gap-1">
            <LanguageSwitcher />
          </div>
        </div>

        <main className="flex flex-1 items-center justify-center py-10">
          <Reveal className="w-full max-w-[26rem]">{children}</Reveal>
        </main>

        <nav className="flex justify-center gap-5 text-sm text-muted lg:justify-start">
          <Link to="/privacy" className="inline-flex min-h-11 items-center rounded-sm hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            {t("footer.privacy")}
          </Link>
          <Link to="/terms" className="inline-flex min-h-11 items-center rounded-sm hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            {t("footer.terms")}
          </Link>
        </nav>
      </div>
    </div>
  );
}

function AuthPanel() {
  const { t } = useTranslation();
  const points = ["point1", "point2", "point3"] as const;

  return (
    <aside className="hidden bg-forest text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      <div data-hero="true" className="group/header flex items-center gap-4 px-10 pt-6 xl:px-16">
        <Link
          to="/"
          aria-label={t("auth.back")}
          title={t("auth.back")}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <Icon name="arrowBack" className="h-5 w-5" />
        </Link>
        <Logo />
      </div>

      <div className="flex flex-1 flex-col justify-center overflow-y-auto px-10 py-10 xl:px-16">
        <h2 className="max-w-lg text-balance font-display text-4xl font-semibold leading-[1.1] tracking-tight xl:text-5xl">
          {t("auth.panel.title")}
        </h2>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-white/70">{t("auth.panel.subtitle")}</p>

        <ul className="mt-8 space-y-3">
          {points.map((point) => (
            <li key={point} className="flex items-center gap-3 text-white/90">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-500 text-forest">
                <Icon name="check" className="h-4 w-4" />
              </span>
              {t(`auth.panel.${point}`)}
            </li>
          ))}
        </ul>

        <BookingPreview className="mt-12" />
      </div>
    </aside>
  );
}
