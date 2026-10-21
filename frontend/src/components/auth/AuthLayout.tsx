import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { LanguageSwitcher } from "../../layouts/LanguageSwitcher";
import { Icon } from "../ui/Icon";
import { Logo } from "../ui/Logo";
import { Rating } from "../ui/Rating";
import { Reveal } from "../ui/Reveal";

/* The frame of /login and /register: the form on one side, a green panel
   about the product on the other. No site header: nothing to click away to
   while signing in. On phones the panel is hidden, the form stays. */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-2">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            aria-label={t("brand")}
            className="rounded-field focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Logo />
          </Link>
          <LanguageSwitcher />
        </div>

        <main className="flex flex-1 items-center justify-center py-12">
          <Reveal className="w-full max-w-sm">{children}</Reveal>
        </main>

        <nav className="flex gap-4 text-sm text-muted">
          <Link to="/privacy" className="hover:text-ink">
            {t("footer.privacy")}
          </Link>
          <Link to="/terms" className="hover:text-ink">
            {t("footer.terms")}
          </Link>
        </nav>
      </div>

      <AuthPanel />
    </div>
  );
}

function AuthPanel() {
  const { t } = useTranslation();
  const points = ["point1", "point2", "point3"] as const;

  return (
    <aside className="hidden bg-brand-700 text-white lg:flex lg:items-center lg:justify-center">
      <div className="max-w-md px-10">
        <h2 className="font-display text-4xl font-semibold leading-tight tracking-tight">
          {t("auth.panel.title")}
        </h2>
        <p className="mt-4 text-lg text-white/80">{t("auth.panel.subtitle")}</p>

        <ul className="mt-8 space-y-3">
          {points.map((point) => (
            <li key={point} className="flex items-center gap-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
                <Icon name="check" className="h-4 w-4" />
              </span>
              {t(`auth.panel.${point}`)}
            </li>
          ))}
        </ul>

        {/* A client's review: the product speaking through a client. */}
        <figure className="mt-12 rounded-card bg-surface p-5 text-ink">
          <Rating value={5} size="sm" />
          <blockquote className="mt-3 text-sm leading-relaxed">“{t("auth.panel.quote")}”</blockquote>
          <figcaption className="mt-3 text-sm text-muted">{t("auth.panel.quoteAuthor")}</figcaption>
        </figure>
      </div>
    </aside>
  );
}
