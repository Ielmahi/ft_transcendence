import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { LOCALES, type Locale } from "../i18n";

/* The frame every page sits in: header, the current page, footer. */

/* The active underline is drawn with ::after so the link keeps the same height
   as its neighbours and stays on the logo's line. */
function navClass({ isActive }: { isActive: boolean }): string {
  const base = "relative leading-none";
  return isActive
    ? `${base} text-ink after:absolute after:inset-x-0 after:-bottom-2 after:h-0.5 after:bg-brand-600`
    : `${base} text-muted hover:text-ink`;
}

export function AppShell() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();

  /* A new page starts at the top. The browser only does this for full page
     loads; in a single-page app we do it ourselves. Only the path counts, so
     changing a search filter (?city=) doesn't jump the page. */
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Sticky and translucent: the page slides under it with a blur. */}
      <header className="sticky top-0 z-40 border-b border-line/70 bg-surface/75 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4">
          {/* items-baseline, not items-center: the logo and the nav have
              different sizes, so only their baselines line up. */}
          <div className="flex items-baseline gap-8">
            <Link to="/" className="font-display text-xl font-semibold leading-none tracking-tight">
              {t("brand")}
            </Link>

            <nav className="hidden items-baseline gap-6 text-sm sm:flex">
              <NavLink to="/cleaners" className={navClass}>
                {t("nav.findCleaner")}
              </NavLink>
              <NavLink to="/dashboard" className={navClass}>
                {t("nav.myBookings")}
              </NavLink>
            </nav>
          </div>

          <div className="ms-auto flex items-center gap-4">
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

            <Avatar name="Ilias El Mahi" size="sm" />
          </div>
        </div>
      </header>

      {/* No width limit here: pages decide, so a hero can reach the screen
          edges while text sections stay inside a Container. */}
      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center">
          {/* © + year + brand is an LTR unit: without dir the symbol moves. */}
          <p dir="ltr" className="rtl:text-end">
            {t("footer.rights", { year: new Date().getFullYear() })}
          </p>
          <nav className="flex gap-4 sm:ms-auto">
            <Link to="/privacy" className="hover:text-ink">
              {t("footer.privacy")}
            </Link>
            <Link to="/terms" className="hover:text-ink">
              {t("footer.terms")}
            </Link>
            {/* /ui is a developer page: the route stays, the link does not, so
                visitors never land on it. */}
          </nav>
        </div>
      </footer>
    </div>
  );
}
