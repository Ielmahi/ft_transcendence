import { Link, NavLink, Outlet } from "react-router";
import { Avatar } from "../components/ui/Avatar";

const LOCALES = ["FR", "AR", "EN"] as const;

/* The frame every page sits in: header on top, footer at the bottom, and the
   current page in between. Written once instead of on every page. */

function navClass({ isActive }: { isActive: boolean }): string {
  return isActive
    ? "text-ink border-b-2 border-brand-600 pb-1"
    : "text-muted hover:text-ink pb-1";
}

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4">
          <Link to="/" className="font-display text-xl">
            M3allem.ma
          </Link>

          <nav className="hidden items-center gap-6 text-sm sm:flex">
            <NavLink to="/cleaners" className={navClass}>
              Find a cleaner
            </NavLink>
            <NavLink to="/dashboard" className={navClass}>
              My bookings
            </NavLink>
          </nav>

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

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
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
