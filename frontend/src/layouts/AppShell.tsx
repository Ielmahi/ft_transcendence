import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { buttonClasses } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../lib/auth/AuthProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { NotificationBell } from "./NotificationBell";
import { UserMenu } from "./UserMenu";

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
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { status, user } = useAuth();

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

            {/* Each role sees its own links: a cleaner doesn't book, so
                "Find a cleaner" is for guests and clients only. */}
            <nav className="hidden items-baseline gap-6 text-sm sm:flex">
              {user?.role !== "provider" && (
                <NavLink to="/cleaners" className={navClass}>
                  {t("nav.findCleaner")}
                </NavLink>
              )}
              {user && (
                <NavLink to="/dashboard" className={navClass}>
                  {t(user.role === "provider" ? "nav.myJobs" : "nav.myBookings")}
                </NavLink>
              )}
            </nav>
          </div>

          <div className="ms-auto flex items-center gap-4">
            <LanguageSwitcher />

            {/* While the session is being checked, a placeholder of the
                avatar's size: no "Log in" flashing for a logged-in user. */}
            {status === "loading" && <Skeleton className="h-8 w-8 rounded-full" />}
            {status === "guest" && (
              <div className="flex items-center gap-2">
                <Link
                  to={`/login?next=${encodeURIComponent(pathname)}`}
                  className="hidden px-2 text-sm font-medium text-ink hover:text-brand-600 sm:inline"
                >
                  {t("nav.login")}
                </Link>
                <Link to="/register" className={buttonClasses({ size: "sm" })}>
                  {t("nav.signup")}
                </Link>
              </div>
            )}
            {user && (
              <div className="flex items-center gap-2">
                <NotificationBell />
                <UserMenu user={user} />
              </div>
            )}
          </div>
        </div>
      </header>

      {/* No width limit here: pages decide, so a hero can reach the screen
          edges while text sections stay inside a Container. */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Brand and what the site does, the main links, then the legal ones:
          Privacy and Terms must be reachable from every page (subject). */}
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-[1fr_auto_auto] sm:gap-16">
          <div className="max-w-xs space-y-2">
            <p className="font-display text-lg font-semibold tracking-tight text-ink">{t("brand")}</p>
            <p className="text-muted">{t("footer.tagline")}</p>
          </div>

          <nav aria-label={t("brand")} className="flex flex-col gap-2 text-muted">
            {user?.role !== "provider" && (
              <Link to="/cleaners" className="hover:text-ink">
                {t("nav.findCleaner")}
              </Link>
            )}
            {status === "guest" && (
              <Link to="/register" className="hover:text-ink">
                {t("footer.becomePro")}
              </Link>
            )}
            {user && (
              <Link to="/dashboard" className="hover:text-ink">
                {t(user.role === "provider" ? "nav.myJobs" : "nav.myBookings")}
              </Link>
            )}
          </nav>

          <nav aria-label={t("footer.legal")} className="flex flex-col gap-2 text-muted">
            <Link to="/privacy" className="hover:text-ink">
              {t("footer.privacy")}
            </Link>
            <Link to="/terms" className="hover:text-ink">
              {t("footer.terms")}
            </Link>
            <Link to="/status" className="hover:text-ink">
              {t("footer.status")}
            </Link>
            {/* /ui is a developer page: the route stays, the link does not, so
                visitors never land on it. */}
          </nav>
        </div>

        <div className="border-t border-line">
          {/* © + year + brand is an LTR unit: without dir the symbol moves. */}
          <p dir="ltr" className="mx-auto max-w-6xl px-4 py-4 text-xs text-muted rtl:text-end">
            {t("footer.rights", { year: new Date().getFullYear() })}
          </p>
        </div>
      </footer>
    </div>
  );
}
