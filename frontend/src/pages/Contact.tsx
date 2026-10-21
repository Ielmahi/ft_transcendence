import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { buttonClasses } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { Icon } from "../components/ui/Icon";
import { useAuth } from "../lib/auth/AuthProvider";
import { usePageTitle } from "../lib/hooks/usePageTitle";

/* /contact: how to reach the team. An email address (the same one as in the
   privacy policy) rather than a form, since nothing on the server receives
   messages; plus the two places that usually answer the question first. */
export function Contact() {
  const { t } = useTranslation();
  const { status } = useAuth();
  usePageTitle(t("contact.title"));

  return (
    <Container className="py-12 sm:py-16">
      <div className="max-w-2xl">
        <h1 className="font-display text-4xl font-semibold tracking-tight">{t("contact.title")}</h1>
        <p className="mt-3 text-lg text-muted">{t("contact.text")}</p>
      </div>

      <div className={`mt-10 grid gap-6 ${status === "guest" ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
        <a
          href="mailto:contact@m3allem.ma"
          className="group flex flex-col rounded-card bg-forest p-6 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:p-8"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-500 text-forest">
            <Icon name="mail" className="h-6 w-6" />
          </span>
          <span className="mt-6 text-sm text-white/70">{t("contact.emailLabel")}</span>
          <span dir="ltr" className="mt-1 text-xl font-semibold group-hover:underline rtl:text-end">
            contact@m3allem.ma
          </span>
        </a>

        <div className="flex flex-col rounded-card border border-line bg-surface p-6 sm:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <Icon name="chat" className="h-6 w-6" />
          </span>
          <h2 className="mt-6 text-lg font-semibold">{t("contact.faqTitle")}</h2>
          <p className="mt-1 flex-1 text-muted">{t("contact.faqText")}</p>
          <Link
            to={{ pathname: "/", hash: "#faq" }}
            className={buttonClasses({ variant: "secondary", className: "mt-6 self-start" })}
          >
            {t("contact.faqLink")}
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>

        {/* Only before signing up: /register sends a logged-in user home. */}
        {status === "guest" && (
          <div className="flex flex-col rounded-card border border-line bg-surface p-6 sm:p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Icon name="briefcase" className="h-6 w-6" />
            </span>
            <h2 className="mt-6 text-lg font-semibold">{t("contact.proTitle")}</h2>
            <p className="mt-1 flex-1 text-muted">{t("contact.proText")}</p>
            <Link
              to="/register?role=provider"
              className={buttonClasses({ variant: "secondary", className: "mt-6 self-start" })}
            >
              {t("contact.proLink")}
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </Container>
  );
}
