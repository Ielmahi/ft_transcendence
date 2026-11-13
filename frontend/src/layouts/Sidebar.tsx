import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { Icon, type IconName } from "../components/ui/Icon";
import { Logo, LogoMark } from "../components/ui/Logo";
import { SidebarItem } from "../components/ui/SidebarItem";
import type { User } from "../lib/api/auth";
import { useAuth } from "../lib/auth/AuthProvider";
import { useDismiss } from "../lib/hooks/useDismiss";
import type { Inbox } from "../lib/hooks/useInbox";
import { useLogout } from "../lib/hooks/useLogout";
import { useRequestCount } from "../lib/hooks/useRequestCount";
import { useNotifications } from "../lib/notifications/NotificationsProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { InboxContent } from "./MessagesMenu";

type RouteItem = { key: string; label: string; icon: IconName; to: string; active: boolean; badge?: number; badgeLabel?: string };

export function Sidebar({
  user,
  inbox,
  collapsed,
  onToggle,
}: {
  user: User;
  inbox: Inbox;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const { pathname, search, hash } = useLocation();
  const { providerProfile } = useAuth();
  const { unread } = useNotifications();
  const isProvider = user.role === "provider";
  const requests = useRequestCount(isProvider);
  const status = new URLSearchParams(search).get("status");
  const onDashboard = pathname === "/dashboard";
  const onBooking = pathname.startsWith("/bookings/");
  const onSettings = pathname === "/settings";

  const before: RouteItem[] = isProvider
    ? [
        {
          key: "requests",
          label: t("sidebar.requests"),
          icon: "inbox",
          to: "/dashboard?status=requested",
          active: onDashboard && (status ?? "requested") === "requested",
          badge: requests,
          badgeLabel: t("sidebar.newRequests", { count: requests }),
        },
        {
          key: "jobs",
          label: t("nav.myJobs"),
          icon: "briefcase",
          to: "/dashboard?status=accepted",
          active: (onDashboard && status !== null && status !== "requested") || onBooking,
        },
      ]
    : [
        {
          key: "bookings",
          label: t("nav.myBookings"),
          icon: "calendar",
          to: "/dashboard",
          active: onDashboard || onBooking,
        },
        { key: "find", label: t("nav.findCleaner"), icon: "search", to: "/cleaners", active: pathname.startsWith("/cleaners") },
      ];

  const profilePath = providerProfile ? `/cleaners/${providerProfile.id}` : null;

  const after: RouteItem[] = isProvider
    ? [
        ...(profilePath
          ? [
              { key: "reviews", label: t("sidebar.reviews"), icon: "star" as IconName, to: `${profilePath}#reviews`, active: false },
              { key: "profile", label: t("sidebar.publicProfile"), icon: "user" as IconName, to: profilePath, active: false },
            ]
          : []),
        {
          key: "availability",
          label: t("sidebar.availability"),
          icon: "clock",
          to: "/settings#availability",
          active: onSettings && hash === "#availability",
        },
        { key: "settings", label: t("nav.settings"), icon: "settings", to: "/settings", active: onSettings && hash !== "#availability" },
      ]
    : [
        {
          key: "notifications",
          label: t("notifications.title"),
          icon: "bell",
          to: "/notifications",
          active: pathname === "/notifications",
          badge: unread,
          badgeLabel: t("notifications.bellUnread", { count: unread }),
        },
        { key: "friends", label: t("nav.friends"), icon: "users", to: "/friends", active: pathname === "/friends" },
        { key: "settings", label: t("nav.settings"), icon: "settings", to: "/settings", active: onSettings },
      ];

  return (
    <aside
      aria-label={t("sidebar.label")}
      className={[
        "fixed inset-y-0 start-0 z-40 hidden flex-col border-e border-line bg-surface transition-[width] duration-200 lg:flex",
        collapsed ? "w-[4.5rem]" : "w-64",
      ].join(" ")}
    >
      <div className={`flex h-16 shrink-0 items-center ${collapsed ? "justify-center px-2" : "px-5"}`}>
        <Link
          to={isProvider ? "/dashboard" : "/"}
          aria-label={t("brand")}
          className="rounded-field focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {collapsed ? <LogoMark className="h-8 w-8" /> : <Logo />}
        </Link>
      </div>

      <nav aria-label={t("nav.main")} className="min-h-0 flex-1 px-3 py-2">
        <ul className="space-y-1">
          {before.map(({ key, ...item }) => (
            <li key={key}>
              <SidebarItem {...item} collapsed={collapsed} />
            </li>
          ))}
          <li>
            <SidebarInbox inbox={inbox} collapsed={collapsed} />
          </li>
          {after.map(({ key, ...item }) => (
            <li key={key}>
              <SidebarItem {...item} collapsed={collapsed} />
            </li>
          ))}
        </ul>
      </nav>

      <div className="shrink-0 space-y-2 border-t border-line p-3">
        <SidebarItem
          icon={collapsed ? "chevronForward" : "chevronBack"}
          label={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
          collapsed={collapsed}
          onClick={onToggle}
          expanded={!collapsed}
        />
        <SidebarAccount user={user} collapsed={collapsed} />
      </div>
    </aside>
  );
}

function SidebarInbox({ inbox, collapsed }: { inbox: Inbox; collapsed: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { reload } = inbox;

  useDismiss(open, () => setOpen(false), [ref], trigger);

  useEffect(() => {
    if (open) reload();
  }, [open, reload]);

  return (
    <div ref={ref} className="relative">
      <SidebarItem
        icon="chat"
        label={t("inbox.title")}
        badge={inbox.waiting}
        badgeLabel={t("inbox.buttonUnread", { count: inbox.waiting })}
        collapsed={collapsed}
        active={open}
        onClick={() => setOpen((o) => !o)}
        expanded={open}
        controls={panelId}
        buttonRef={trigger}
      />
      {open && (
        <div
          id={panelId}
          className="absolute start-full top-0 z-50 ms-3 flex w-[22rem] flex-col overflow-hidden rounded-card border border-line bg-surface shadow-lift"
        >
          <InboxContent inbox={inbox} onNavigate={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

function SidebarAccount({ user, collapsed }: { user: User; collapsed: boolean }) {
  const { t } = useTranslation();
  const logout = useLogout();
  const role = t(`sidebar.role.${user.role}`);

  const logoutButton = (
    <button
      type="button"
      onClick={() => void logout()}
      aria-label={t("nav.logout")}
      title={t("nav.logout")}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-field text-muted transition-colors hover:bg-sand hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <Icon name="logout" className="h-[1.125rem] w-[1.125rem]" />
    </button>
  );

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-1">
        <Link
          to={`/users/${user.id}`}
          aria-label={`${user.fullName}, ${role}`}
          title={user.fullName}
          className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
        </Link>
        <LanguageSwitcher compact up />
        {logoutButton}
      </div>
    );
  }

  return (
    <div className="rounded-card bg-sand/60 p-2">
      <Link
        to={`/users/${user.id}`}
        className="flex items-center gap-3 rounded-field p-1.5 transition-colors hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
        <span className="min-w-0">
          <span dir="auto" className="block truncate text-sm font-semibold text-ink">
            {user.fullName}
          </span>
          <span className="block truncate text-xs text-muted">{role}</span>
        </span>
      </Link>
      <div className="mt-1 flex items-center justify-between gap-1">
        <LanguageSwitcher up />
        {logoutButton}
      </div>
    </div>
  );
}
