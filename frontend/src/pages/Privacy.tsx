import { useTranslation } from "react-i18next";
import { Container } from "../components/ui/Container";
import { LegalSections } from "./legal-sections";
import { usePageTitle } from "../lib/hooks/usePageTitle";

export function Privacy() {
  const { t } = useTranslation("legal");
  usePageTitle(t("privacy.title"));

  return (
    <Container className="py-12">
      <article className="max-w-2xl space-y-6">
        <header className="space-y-1">
          <h1 className="font-display text-3xl">{t("privacy.title")}</h1>
          <p className="text-sm text-muted">{t("updated")}</p>
        </header>

        <LegalSections namespaceKey="privacy" />
      </article>
    </Container>
  );
}
