import { useTranslation } from "react-i18next";

type Section = {
  heading: string;
  body: string;
};

type LegalSectionsProps = {
  namespaceKey: "privacy" | "terms";
};

export function LegalSections({ namespaceKey }: LegalSectionsProps) {
  const { t } = useTranslation("legal");

  const sections = t(`${namespaceKey}.sections`, { returnObjects: true }) as Section[];

  return (
    <>
      {sections.map((section) => (
        <section key={section.heading} className="space-y-2">
          <h2 className="font-medium">{section.heading}</h2>
          <p className="text-muted">{section.body}</p>
        </section>
      ))}
    </>
  );
}
