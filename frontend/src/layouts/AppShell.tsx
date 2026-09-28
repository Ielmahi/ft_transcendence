import { Link, NavLink, Outlet } from "react-router";
import { Avatar } from "../components/ui/Avatar";

const LOCALES = ["FR", "AR", "EN"] as const;

/* The frame every page sits in: header on top, footer at the bottom, and the
   current page in between. Written once instead of on every page. */

/* The active underline is drawn with ::after so the link keeps the same height
   as its neighbours and stays on the logo's line. */
function navClass({ isActive }: { isActive: boolean }): string {
  const base = "relative leading-none";
  return isActive
    ? `${base} text-ink after:absolute after:inset-x-0 after:-bottom-2 after:h-0.5 after:bg-brand-600`
    : `${base} text-muted hover:text-ink`;
}

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4">
          {/* items-baseline, not items-center: the serif logo and the sans nav
              have different metrics, so only their baselines line up. */}
          <div className="flex items-baseline gap-8">
            <Link to="/" className="font-display text-xl leading-none">
              M3allem.ma
            </Link>

            <nav className="hidden items-baseline gap-6 text-sm sm:flex">
              <NavLink to="/cleaners" className={navClass}>
                Find a cleaner
              </NavLink>
              <NavLink to="/dashboard" className={navClass}>
                My bookings
              </NavLink>
            </nav>
          </div>

          <div className="ms-auto flex items-center gap-4">
            {/* Placeholder until i18n is wired: it will switch the language. */}
            <div className="flex items-center gap-2 text-sm">
              {LOCALES.map((locale) => (
                <button
                  key={locale}
                  type="button"
                  className="text-muted hover:text-ink"
                >
                  {locale}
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
          <p>© {new Date().getFullYear()} M3allem.ma</p>
          <nav className="flex gap-4 sm:ms-auto">
            <Link to="/privacy" className="hover:text-ink">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-ink">
              Terms
            </Link>
            <Link to="/ui" className="hover:text-ink">
              Design system
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
