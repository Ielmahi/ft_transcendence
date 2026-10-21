import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { Avatar } from "../components/ui/Avatar";
import { Icon } from "../components/ui/Icon";
import { useToast } from "../components/ui/Toast";
import type { User } from "../lib/api/auth";
import { getFriendRequests } from "../lib/api/friends";
import { useAuth } from "../lib/auth/AuthProvider";

/* The avatar in the header, opening a small panel: who you are, bookings
   or jobs, settings, log out.
   A "disclosure" (a button that shows/hides a panel, aria-expanded), not an
   ARIA menu: a real menu promises arrow-key navigation, a disclosure doesn't. */
export function UserMenu({ user }: { user: User }) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  /* Friend requests waiting for an answer, read each time the menu opens. */
  const [incoming, setIncoming] = useState(0);
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    let current = true;
    getFriendRequests().then(
      (requests) => current && setIncoming(requests.incoming.length),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [open]);

  /* Closes on a click outside or on Escape, like every menu people know. */
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function onLogout() {
    setOpen(false);
    await logout();
    toast(t("auth.loggedOut"), "info");
    navigate("/");
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
        <Icon name="chevronDown" className={`h-4 w-4 text-muted transition-transform group-data-[hero=true]/header:text-white ${open ? "rotate-180" : ""}`} />
        <span className="sr-only">{t("nav.account")}</span>
      </button>

      {open && (
        <div
          id={panelId}
          className="fixed inset-x-4 top-[4.25rem] sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-3 sm:w-64 rounded-card border border-line bg-surface p-2 shadow-xl"
        >
          <div className="px-3 py-2">
            <p dir="auto" className="truncate font-medium">
              {user.fullName}
            </p>
            <p className="truncate text-sm text-muted">{user.email}</p>
          </div>
          <div className="my-1 border-t border-line" />
          <Link
            to={`/users/${user.id}`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-field px-3 py-2 text-sm hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Icon name="user" className="h-4 w-4 text-muted" />
            {t("nav.myProfile")}
          </Link>
          <Link
            to={incoming > 0 ? "/friends?tab=received" : "/friends"}
            onClick={() => setOpen(false)}
            className="flex items-center justify-between rounded-field px-3 py-2 text-sm hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <span className="flex items-center gap-3">
              <Icon name="users" className="h-4 w-4 text-muted" />
              {t("nav.friends")}
            </span>
            {incoming > 0 && (
              <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-medium text-white">
                {incoming}
                <span className="sr-only"> {t("nav.friendRequests", { count: incoming })}</span>
              </span>
            )}
          </Link>
          {/* Also here because the header links are hidden on phones. */}
          <Link
            to="/dashboard"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-field px-3 py-2 text-sm hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Icon name="calendar" className="h-4 w-4 text-muted" />
            {t(user.role === "provider" ? "nav.myJobs" : "nav.myBookings")}
          </Link>
          <Link
            to="/settings"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-field px-3 py-2 text-sm hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Icon name="settings" className="h-4 w-4 text-muted" />
            {t("nav.settings")}
          </Link>
          <div className="my-1 border-t border-line" />
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-field px-3 py-2 text-start text-sm text-danger hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Icon name="logout" className="h-4 w-4" />
            {t("nav.logout")}
          </button>
        </div>
      )}
    </div>
  );
}
