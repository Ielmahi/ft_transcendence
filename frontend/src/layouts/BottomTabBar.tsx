import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink } from "react-router";
import { CountBadge } from "../components/ui/CountBadge";
import { Icon, type IconName } from "../components/ui/Icon";
import type { Inbox } from "../lib/hooks/useInbox";
import { InboxSheet } from "./MessagesMenu";

export type NavRole = "guest" | "customer" | "provider";

type Tab =
  | { kind: "route"; to: string; label: string; icon: IconName; end?: boolean; plain?: boolean }
  | { kind: "inbox"; label: string; icon: IconName };

const tabBase =
  "flex w-full flex-col items-center gap-1 rounded-field px-1 pb-1.5 pt-2 text-[0.6875rem] font-medium leading-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus";

export function BottomTabBar({ role, inbox, loginHref }: { role: NavRole; inbox: Inbox; loginHref: string }) {
  const { t } = useTranslation();
  const [inboxOpen, setInboxOpen] = useState(false);
  const inboxTrigger = useRef<HTMLButtonElement>(null);

  const home: Tab = { kind: "route", to: "/", end: true, label: t("nav.tab.home"), icon: "home" };
  const find: Tab = { kind: "route", to: "/cleaners", label: t("nav.tab.find"), icon: "search" };
  const messages: Tab = { kind: "inbox", label: t("nav.tab.messages"), icon: "chat" };
  const friends: Tab = { kind: "route", to: "/friends", label: t("nav.tab.friends"), icon: "users" };

  const tabs: Tab[] =
    role === "guest"
      ? [
          home,
          find,
          { kind: "route", to: "/register?role=provider", plain: true, label: t("nav.tab.forPros"), icon: "briefcase" },
          { kind: "route", to: loginHref, plain: true, label: t("nav.tab.login"), icon: "user" },
        ]
      : role === "customer"
        ? [home, find, { kind: "route", to: "/dashboard", label: t("nav.tab.bookings"), icon: "calendar" }, messages, friends]
        : [
            { kind: "route", to: "/dashboard", label: t("nav.tab.jobs"), icon: "briefcase" },
            messages,
            friends,
            { kind: "route", to: "/settings", label: t("nav.tab.settings"), icon: "settings" },
          ];

  return (
    <>
      <nav
        aria-label={t("nav.main")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className={`mx-auto grid max-w-lg px-1 ${tabs.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
          {tabs.map((tab) => (
            <li key={tab.kind === "inbox" ? "inbox" : tab.to}>
              {tab.kind === "inbox" ? (
                <button
                  ref={inboxTrigger}
                  type="button"
                  aria-expanded={inboxOpen}
                  aria-haspopup="dialog"
                  onClick={() => setInboxOpen((o) => !o)}
                  className={tabBase}
                >
                  <TabFace icon={tab.icon} label={tab.label} active={inboxOpen} badge={inbox.waiting} />
                  {inbox.waiting > 0 && <span className="sr-only">{t("inbox.buttonUnread", { count: inbox.waiting })}</span>}
                </button>
              ) : tab.plain ? (
                <Link to={tab.to} className={tabBase}>
                  <TabFace icon={tab.icon} label={tab.label} active={false} />
                </Link>
              ) : (
                <NavLink to={tab.to} end={tab.end} className={tabBase}>
                  {({ isActive }) => <TabFace icon={tab.icon} label={tab.label} active={isActive} />}
                </NavLink>
              )}
            </li>
          ))}
        </ul>
      </nav>

      {role !== "guest" && (
        <InboxSheet inbox={inbox} open={inboxOpen} onClose={() => setInboxOpen(false)} trigger={inboxTrigger} />
      )}
    </>
  );
}

function TabFace({ icon, label, active, badge = 0 }: { icon: IconName; label: string; active: boolean; badge?: number }) {
  return (
    <>
      <span
        className={[
          "relative flex h-8 w-14 items-center justify-center rounded-full transition-colors",
          active ? "bg-brand-600 text-on-brand" : "text-muted",
        ].join(" ")}
      >
        <Icon name={icon} className="h-5 w-5" />
        <CountBadge count={badge} max={9} className="absolute -top-0.5 end-2" />
      </span>
      <span className={`max-w-full truncate ${active ? "font-semibold text-ink" : "text-muted"}`}>{label}</span>
    </>
  );
}
