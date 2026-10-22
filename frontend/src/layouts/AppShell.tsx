import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { buttonClasses } from "../components/ui/Button";
import { Icon, type IconName } from "../components/ui/Icon";
import { Logo } from "../components/ui/Logo";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../lib/auth/AuthProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MessagesMenu } from "./MessagesMenu";
import { NotificationBell } from "./NotificationBell";
import { PageFallback } from "./PageFallback";
import { ServicesMenu } from "./ServicesMenu";
import { UserMenu } from "./UserMenu";

/* The frame every page sits in: header, the current page, footer. */

/* Desktop links: the active one gets a pill behind it. Over the home photo
   (header data-hero="true") they turn white. */
function navClass({ isActive }: { isActive: boolean }): string {
  const base = "rounded-field px-3 py-2 text-sm font-medium transition-colors";
  return isActive
    ? `${base} bg-brand-50 text-brand-700 group-data-[hero=true]/header:bg-white/15 group-data-[hero=true]/header:text-white`
    : `${base} text-muted hover:bg-sand hover:text-ink group-data-[hero=true]/header:text-white/85 group-data-[hero=true]/header:hover:bg-white/10 group-data-[hero=true]/header:hover:text-white`;
}

/* Phone menu links: full-width rows. */
function mobileNavClass({ isActive }: { isActive: boolean }): string {
  const base = "flex items-center gap-3 rounded-field px-3 py-3 text-base font-medium";
  return isActive ? `${base} bg-brand-50 text-brand-700` : `${base} text-ink hover:bg-sand`;
}

export function AppShell() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { status, user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  /* A new page closes the phone menu. */
  useEffect(() => setMenuOpen(false), [pathname]);

  /* On the home page the header starts transparent over the hero photo, with
     white text, and turns solid as soon as the page scrolls (or the phone
     menu opens), like the sites people know. Everywhere else it is solid. */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const overHero = pathname === "/" && !scrolled && !menuOpen;

  const isProvider = user?.role === "provider";
  const loginHref = `/login?next=${encodeURIComponent(pathname)}`;
  const dashboardLabel = t(isProvider ? "nav.myJobs" : "nav.myBookings");

  /* Phone menu: every link, as full-width rows. Each role sees its own: a
     cleaner doesn't book, so the search is for guests and clients only;
     "Become a cleaner" only makes sense before signing up. */
  const mobileLinks: { to: string; label: string; icon: IconName }[] = [
    { to: "/", label: t("nav.home"), icon: "home" },
  ];
  if (!isProvider) mobileLinks.push({ to: "/cleaners", label: t("nav.findCleaner"), icon: "search" });
  mobileLinks.push({ to: "/#how", label: t("nav.howItWorks"), icon: "check" });
  if (user) mobileLinks.push({ to: "/dashboard", label: dashboardLabel, icon: "calendar" });
  if (status === "guest") mobileLinks.push({ to: "/register?role=provider", label: t("nav.becomePro"), icon: "briefcase" });
  mobileLinks.push({ to: "/contact", label: t("nav.contact"), icon: "mail" });

  return (
    <div className="flex min-h-screen flex-col">
      <header
        data-hero={overHero}
        className={`group/header sticky top-0 z-40 border-b transition-colors duration-300 ${
          overHero ? "border-transparent bg-transparent" : "border-line bg-surface"
        }`}
      >
        {/* Full width, like the sites people know: the logo at the far start
            (never further in than the page text below it, hence px-4 until
            the page is wide enough),
            the links in the middle, the language and the account at the end. */}
        <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-6 px-4 lg:h-20 xl:px-10">
          <Link
            to="/"
            aria-label={t("brand")}
            className="shrink-0 rounded-field focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Logo />
          </Link>

          <nav className="hidden flex-1 items-center justify-center gap-1 lg:flex">
            <NavLink to="/" end className={navClass}>
              {t("nav.home")}
            </NavLink>
            {!isProvider && <ServicesMenu className={navClass({ isActive: false })} />}
            <Link to={{ pathname: "/", hash: "#how" }} className={navClass({ isActive: false })}>
              {t("nav.howItWorks")}
            </Link>
            {status === "guest" && (
              <NavLink to="/register?role=provider" className={navClass}>
                {t("nav.becomePro")}
              </NavLink>
            )}
            {user && (
              <NavLink to="/dashboard" className={navClass}>
                {dashboardLabel}
              </NavLink>
            )}
            <NavLink to="/contact" className={navClass}>
              {t("nav.contact")}
            </NavLink>
          </nav>

          <div className="ms-auto flex items-center gap-2 lg:ms-0">
            <LanguageSwitcher />

            {/* While the session is being checked, a placeholder of the
                avatar's size: no "Log in" flashing for a logged-in user. */}
            {status === "loading" && (
              <Skeleton className="h-9 w-9 rounded-full group-data-[hero=true]/header:bg-white/20" />
            )}
            {status === "guest" && (
              <Link
                to={loginHref}
                aria-label={t("nav.login")}
                title={t("nav.login")}
                className="hidden h-10 w-10 items-center justify-center rounded-full border border-line text-ink hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:flex group-data-[hero=true]/header:border-white/40 group-data-[hero=true]/header:text-white group-data-[hero=true]/header:hover:bg-white/10"
              >
                <Icon name="user" className="h-5 w-5" />
              </Link>
            )}
            {user && (
              <div className="flex items-center gap-2">
                <MessagesMenu />
                <NotificationBell />
                <UserMenu user={user} />
              </div>
            )}

            {/* The main action of the site, everywhere: book a cleaning. */}
            {/* Phones and tablets: the links fold into a menu instead of disappearing. */}
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-9 w-9 items-center justify-center rounded-field text-ink hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:hidden group-data-[hero=true]/header:text-white group-data-[hero=true]/header:hover:bg-white/10"
            >
              <Icon name={menuOpen ? "close" : "menu"} className="h-5 w-5" />
              <span className="sr-only">{t("nav.menu")}</span>
            </button>
          </div>
        </div>

        {menuOpen && (
          <div id="mobile-menu" className="border-t border-line bg-surface lg:hidden">
            <nav className="mx-auto flex max-w-[90rem] flex-col gap-1 px-4 py-3">
              {mobileLinks.map((link) =>
                /* A #section link isn't a page of its own: never shown as active. */
                link.to.includes("#") ? (
                  <Link key={link.to} to={link.to} className={mobileNavClass({ isActive: false })}>
                    <Icon name={link.icon} className="h-5 w-5 text-muted" />
                    {link.label}
                  </Link>
                ) : (
                  <NavLink key={link.to} to={link.to} end={link.to === "/"} className={mobileNavClass}>
                    <Icon name={link.icon} className="h-5 w-5 text-muted" />
                    {link.label}
                  </NavLink>
                ),
              )}
              {status === "guest" && (
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-3">
                  <Link to={loginHref} className={buttonClasses({ variant: "secondary" })}>
                    {t("nav.login")}
                  </Link>
                  <Link to="/register" className={buttonClasses()}>
                    {t("nav.signup")}
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}
      </header>

      {/* No width limit here: pages decide, so a hero can reach the screen
          edges while text sections stay inside a Container. */}
      <main className="flex-1">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>

      {/* Brand, links for clients, for cleaners, the legal pages: Privacy and
          Terms must be reachable from every page (subject). */}
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 text-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-xs space-y-3">
            <Logo />
            <p className="text-muted">{t("footer.tagline")}</p>
          </div>

          <FooterColumn title={t("footer.clients")}>
            <Link to="/cleaners" className="hover:text-ink">
              {t("nav.findCleaner")}
            </Link>
            <Link to={{ pathname: "/", hash: "#how" }} className="hover:text-ink">
              {t("nav.howItWorks")}
            </Link>
            <Link to={{ pathname: "/", hash: "#faq" }} className="hover:text-ink">
              {t("nav.faq")}
            </Link>
          </FooterColumn>

          {/* Cleaner links only where they lead somewhere: a guest can sign
              up or log in, a cleaner gets their own pages, and a logged-in
              client has no use for them (/login and /register would just send
              them back home). */}
          {status === "guest" && (
            <FooterColumn title={t("footer.pros")}>
              <Link to="/register?role=provider" className="hover:text-ink">
                {t("nav.becomePro")}
              </Link>
              <Link to="/login?next=%2Fdashboard" className="hover:text-ink">
                {t("footer.proLogin")}
              </Link>
            </FooterColumn>
          )}
          {user?.role === "provider" && (
            <FooterColumn title={t("footer.pros")}>
              <Link to="/dashboard" className="hover:text-ink">
                {t("nav.myJobs")}
              </Link>
              <Link to="/settings" className="hover:text-ink">
                {t("nav.settings")}
              </Link>
            </FooterColumn>
          )}

          <FooterColumn title={t("footer.legal")}>
            <Link to="/privacy" className="hover:text-ink">
              {t("footer.privacy")}
            </Link>
            <Link to="/terms" className="hover:text-ink">
              {t("footer.terms")}
            </Link>
            {/* /ui is a developer page: the route stays, the link does not, so
                visitors never land on it. */}
          </FooterColumn>
        </div>

        <div className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-muted sm:flex-row sm:justify-between">
            {/* © + year + brand is an LTR unit: without dir the symbol moves. */}
            <p dir="ltr" className="rtl:text-end">
              {t("footer.rights", { year: new Date().getFullYear() })}
            </p>
            <p>{t("footer.madeIn")}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title} className="space-y-3">
      <p className="font-semibold text-ink">{title}</p>
      <div className="flex flex-col gap-2 text-muted">{children}</div>
    </nav>
  );
}
