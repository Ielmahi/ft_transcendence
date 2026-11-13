import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { Icon } from "../components/ui/Icon";
import { Sheet } from "../components/ui/Sheet";
import { LOCALES, type Locale } from "../i18n";
import type { User } from "../lib/api/auth";
import { getFriendRequests } from "../lib/api/friends";
import { useChangeLanguage } from "../lib/hooks/useChangeLanguage";
import { useDismiss } from "../lib/hooks/useDismiss";
import { useLogout } from "../lib/hooks/useLogout";
import { useMediaQuery } from "../lib/hooks/useMediaQuery";
import { dropdownPanel, menuItem } from "./headerStyles";
import { NATIVE_NAMES } from "./LanguageSwitcher";

export function UserMenu({ user }: { user: User }) {
  const { t, i18n } = useTranslation();
  const logout = useLogout();
  const changeLanguage = useChangeLanguage();
  const desktop = useMediaQuery("(min-width: 48rem)");
  const [open, setOpen] = useState(false);
  const [incoming, setIncoming] = useState(0);
  const panelId = useId();
  const languageId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = (LOCALES as readonly string[]).includes(i18n.language) ? (i18n.language as Locale) : "fr";

  useDismiss(open, () => setOpen(false), [ref, sheet], trigger);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getFriendRequests().then(
      (requests) => active && setIncoming(requests.incoming.length),
      () => {},
    );
    return () => {
      active = false;
    };
  }, [open]);

  async function onLogout() {
    setOpen(false);
    await logout();
  }

  const content = (
    <div className="p-2">
      <div className="flex items-center gap-3 px-3 py-2">
        <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
        <div className="min-w-0">
          <p dir="auto" className="truncate font-medium">
            {user.fullName}
          </p>
          <p dir="ltr" className="truncate text-sm text-muted rtl:text-end">
            {user.email}
          </p>
        </div>
      </div>

      <div className="my-1 border-t border-line" />

      <Link onClick={() => setOpen(false)} to={`/users/${user.id}`} className={menuItem}>
        <Icon name="user" className="h-4 w-4 text-muted" />
        {t("nav.myProfile")}
      </Link>
      <Link onClick={() => setOpen(false)} to={incoming > 0 ? "/friends?tab=received" : "/friends"} className={`${menuItem} justify-between`}>
        <span className="flex items-center gap-3">
          <Icon name="users" className="h-4 w-4 text-muted" />
          {t("nav.friends")}
        </span>
        {incoming > 0 && (
          <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-medium text-on-brand">
            {incoming}
            <span className="sr-only"> {t("nav.friendRequests", { count: incoming })}</span>
          </span>
        )}
      </Link>
      <Link onClick={() => setOpen(false)} to="/dashboard" className={menuItem}>
        <Icon name="calendar" className="h-4 w-4 text-muted" />
        {t(user.role === "provider" ? "nav.myJobs" : "nav.myBookings")}
      </Link>
      <Link onClick={() => setOpen(false)} to="/settings" className={menuItem}>
        <Icon name="settings" className="h-4 w-4 text-muted" />
        {t("nav.settings")}
      </Link>

      <div className="my-1 border-t border-line" />

      <div role="group" aria-labelledby={languageId} className="px-3 py-2">
        <p id={languageId} className="flex items-center gap-2 text-xs font-medium text-muted">
          <Icon name="globe" className="h-3.5 w-3.5" />
          {t("nav.language")}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-field bg-sand p-1">
          {LOCALES.map((locale) => (
            <button
              key={locale}
              type="button"
              lang={locale}
              aria-pressed={current === locale}
              onClick={() => changeLanguage(locale).catch(() => {})}
              className={[
                "rounded-[0.5rem] px-2 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                current === locale ? "bg-surface text-ink shadow-soft" : "text-muted hover:text-ink",
              ].join(" ")}
            >
              {NATIVE_NAMES[locale]}
            </button>
          ))}
        </div>
      </div>

      <div className="my-1 border-t border-line" />

      <button type="button" onClick={onLogout} className={`${menuItem} text-danger`}>
        <Icon name="logout" className="h-4 w-4" />
        {t("nav.logout")}
      </button>
    </div>
  );

  return (
    <div ref={ref} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-1 rounded-full p-1 transition-colors hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-focus group-data-[hero=true]/header:hover:bg-white/10"
      >
        <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
        <Icon name="chevronDown" className={`hidden h-4 w-4 text-muted transition-transform md:block group-data-[hero=true]/header:text-white/85 ${open ? "rotate-180" : ""}`} />
        <span className="sr-only">{t("nav.account")}</span>
      </button>

      {desktop ? (
        open && (
          <div id={panelId} className={`${dropdownPanel} w-72`}>
            {content}
          </div>
        )
      ) : (
        <Sheet open={open} label={t("nav.account")} panelRef={sheet}>
          <div id={panelId} className="min-h-0 overflow-y-auto">
            {content}
          </div>
        </Sheet>
      )}
    </div>
  );
}
