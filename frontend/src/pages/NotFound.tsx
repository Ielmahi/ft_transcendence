import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { buttonClasses } from "../components/ui/Button";
import { usePageTitle } from "../lib/hooks/usePageTitle";

export function NotFound() {
  const { t } = useTranslation();
  usePageTitle(t("notFound.title"));

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-24 text-center">
      <p className="font-display text-5xl text-brand-600">404</p>
      <h1 className="font-display text-2xl">{t("notFound.title")}</h1>
      <p className="text-muted">{t("notFound.text")}</p>
      <Link to="/" className={buttonClasses()}>
        {t("notFound.back")}
      </Link>
    </div>
  );
}
