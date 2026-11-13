import { Suspense, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, Outlet } from "react-router";
import { Logo } from "../components/ui/Logo";
import { BottomTabBar } from "./BottomTabBar";
import { PageFallback } from "./PageFallback";
import { SiteHeader, SkipLink, useShell } from "./shell";

export function AppShell() {
  const { t } = useTranslation();
  const { user, inbox, role, loginHref, showTabs } = useShell();
  const main = useRef<HTMLElement>(null);
  const isProvider = role === "provider";

  return (
    <div className="flex min-h-screen flex-col pb-[var(--tabbar-h)]">
      <SkipLink target={main} />
      <SiteHeader role={role} inbox={inbox} loginHref={loginHref} />

      <main ref={main} id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 text-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-xs space-y-3">
            <Logo />
            <p className="text-muted">{t("footer.tagline")}</p>
          </div>

          {!isProvider && (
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
          )}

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
            <Link to="/status" className="hover:text-ink">
              {t("footer.status")}
            </Link>
            <Link to="/contact" className="hover:text-ink">
              {t("nav.contact")}
            </Link>
          </FooterColumn>
        </div>

        <div className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-muted sm:flex-row sm:justify-between">
            <p dir="ltr" className="rtl:text-end">
              {t("footer.rights", { year: new Date().getFullYear() })}
            </p>
            <p>{t("footer.madeIn")}</p>
          </div>
        </div>
      </footer>

      {showTabs && <BottomTabBar role={role} inbox={inbox} loginHref={loginHref} />}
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
