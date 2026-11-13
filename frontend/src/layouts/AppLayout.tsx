import { Suspense, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { BottomTabBar } from "./BottomTabBar";
import { NotificationBell } from "./NotificationBell";
import { PageFallback } from "./PageFallback";
import { SiteHeader, SkipLink, useScrolled, useShell } from "./shell";
import { Sidebar } from "./Sidebar";

const COLLAPSED_KEY = "m3allem.sidebar";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "collapsed";
  } catch {
    return false;
  }
}

export function AppLayout() {
  const { t } = useTranslation();
  const { user, inbox, role, loginHref, showTabs } = useShell();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const scrolled = useScrolled();
  const main = useRef<HTMLElement>(null);

  function toggle() {
    setCollapsed((value) => {
      const next = !value;
      try {
        localStorage.setItem(COLLAPSED_KEY, next ? "collapsed" : "open");
      } catch {
      }
      return next;
    });
  }

  const firstName = user?.fullName.trim().split(/\s+/)[0] ?? "";

  return (
    <div className="min-h-screen pb-[var(--tabbar-h)] lg:pb-0">
      <SkipLink target={main} />

      {user && <Sidebar user={user} inbox={inbox} collapsed={collapsed} onToggle={toggle} />}

      <div
        className={[
          "flex min-h-screen flex-col transition-[padding] duration-200",
          user ? (collapsed ? "lg:ps-[4.5rem]" : "lg:ps-64") : "",
        ].join(" ")}
      >
        <SiteHeader role={role} inbox={inbox} loginHref={loginHref} className={user ? "lg:hidden" : ""} />

        {user && (
          <header
            className={[
              "sticky top-0 z-30 hidden h-16 items-center gap-3 border-b px-6 transition-[background-color,border-color,box-shadow] duration-200 lg:flex xl:px-10",
              `border-line bg-surface ${scrolled ? "shadow-soft" : ""}`,
            ].join(" ")}
          >
            <p dir="auto" className="truncate text-sm text-muted">
              {t("sidebar.hello", { name: firstName })}
            </p>
            <div className="ms-auto flex items-center gap-1">
              <NotificationBell />
            </div>
          </header>
        )}

        <main ref={main} id="main" tabIndex={-1} className="flex-1 focus:outline-none">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {showTabs && <BottomTabBar role={role} inbox={inbox} loginHref={loginHref} />}
    </div>
  );
}
