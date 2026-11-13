import { useEffect, useState, type MouseEvent, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation } from "react-router";
import { buttonClasses } from "../components/ui/Button";
import { Logo } from "../components/ui/Logo";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../lib/auth/AuthProvider";
import { useInbox, type Inbox } from "../lib/hooks/useInbox";
import type { NavRole } from "./BottomTabBar";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MessagesMenu } from "./MessagesMenu";
import { NotificationBell } from "./NotificationBell";
import { UserMenu } from "./UserMenu";

type NavItem = { to: string; label: string; end?: boolean; hash?: boolean; wide?: boolean };

const linkBase =
  "h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-focus";

export function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return scrolled;
}

export function useShell() {
  const { pathname, search } = useLocation();
  const { status, user } = useAuth();
  const inbox = useInbox(Boolean(user));
  const role: NavRole = user ? (user.role === "provider" ? "provider" : "customer") : "guest";
  const loginHref = `/login?next=${encodeURIComponent(pathname)}`;
  const chatFull = pathname.startsWith("/bookings/") && new URLSearchParams(search).get("chat") === "1";
  const showTabs = status !== "loading" && !chatFull;

  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-tabbar", showTabs);
    return () => root.removeAttribute("data-tabbar");
  }, [showTabs]);

  return { status, user, inbox, role, loginHref, showTabs };
}

export function SkipLink({ target }: { target: RefObject<HTMLElement | null> }) {
  const { t } = useTranslation();

  function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    target.current?.focus();
    target.current?.scrollIntoView();
  }

  return (
    <a
      href="#main"
      onClick={skipToContent}
      className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-[60] focus:rounded-field focus:bg-ink focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-surface focus:outline-none focus:ring-2 focus:ring-focus focus:ring-offset-2 focus:ring-offset-ground"
    >
      {t("nav.skip")}
    </a>
  );
}

export function SiteHeader({
  role,
  inbox,
  loginHref,
  className = "",
}: {
  role: NavRole;
  inbox: Inbox;
  loginHref: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const { status, user } = useAuth();
  const { pathname } = useLocation();
  const scrolled = useScrolled();
  const overHero = pathname === "/" && !scrolled;

  const links: NavItem[] =
    role === "guest"
      ? [
          { to: "/", end: true, label: t("nav.home") },
          { to: "/cleaners", label: t("nav.findCleaner") },
          { to: "/#how", hash: true, wide: true, label: t("nav.howItWorks") },
          { to: "/register?role=provider", label: t("nav.becomePro") },
          { to: "/contact", wide: true, label: t("nav.contact") },
        ]
      : role === "customer"
        ? [
            { to: "/", end: true, label: t("nav.home") },
            { to: "/cleaners", label: t("nav.findCleaner") },
            { to: "/dashboard", label: t("nav.myBookings") },
            { to: "/friends", label: t("nav.friends") },
            { to: "/contact", wide: true, label: t("nav.contact") },
          ]
        : [
            { to: "/dashboard", label: t("nav.myJobs") },
            { to: "/friends", label: t("nav.friends") },
            { to: "/contact", label: t("nav.contact") },
          ];

  return (
      <header
        data-hero={overHero}
        className={[
          className,
          "group/header sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] transition-[background-color,border-color,box-shadow] duration-200",
          overHero ? "border-transparent bg-transparent" : `border-line bg-surface ${scrolled ? "shadow-soft" : ""}`,
        ].join(" ")}
      >
        <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-4 md:h-16 md:gap-6 lg:h-[4.5rem] xl:px-10">
          <Link
            to="/"
            aria-label={t("brand")}
            className="shrink-0 rounded-field focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <Logo />
          </Link>

          <nav aria-label={t("nav.main")} className="hidden min-w-0 flex-1 items-center justify-center gap-1 md:flex">
            {links.map((item) => (
              <DesktopLink key={item.to} item={item} />
            ))}
          </nav>

          <div className="ms-auto flex items-center gap-1 md:ms-0">
            {status === "loading" && <Skeleton className="h-10 w-10 rounded-full group-data-[hero=true]/header:bg-white/20" />}

            {status === "guest" && (
              <>
                <LanguageSwitcher compact />
                <Link
                  to={loginHref}
                  className="hidden h-10 items-center rounded-full px-4 text-sm font-semibold text-ink transition-colors hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-focus md:inline-flex group-data-[hero=true]/header:text-white group-data-[hero=true]/header:hover:bg-white/10"
                >
                  {t("nav.login")}
                </Link>
                <Link to="/register" className={buttonClasses({ size: "sm", className: "h-10! rounded-full! px-4!" })}>
                  {t("nav.signup")}
                </Link>
              </>
            )}

            {user && (
              <>
                <div className="hidden md:block">
                  <MessagesMenu inbox={inbox} />
                </div>
                <NotificationBell />
                <div className="ms-1">
                  <UserMenu user={user} />
                </div>
              </>
            )}
          </div>
        </div>
      </header>
  );
}

const onHero = "group-data-[hero=true]/header:text-white/85 group-data-[hero=true]/header:hover:bg-white/10 group-data-[hero=true]/header:hover:text-white";

function DesktopLink({ item }: { item: NavItem }) {
  const visibility = item.wide ? "hidden lg:flex" : "flex";

  if (item.hash) {
    return (
      <Link to={item.to} className={`${linkBase} ${visibility} text-muted hover:bg-sand hover:text-ink ${onHero}`}>
        {item.label}
      </Link>
    );
  }

  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `${linkBase} ${visibility} ${isActive ? "bg-sand text-ink group-data-[hero=true]/header:bg-white/15 group-data-[hero=true]/header:text-white" : `text-muted hover:bg-sand/70 hover:text-ink ${onHero}`}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-highlight group-data-[hero=true]/header:bg-brand-500" />}
          {item.label}
        </>
      )}
    </NavLink>
  );
}
