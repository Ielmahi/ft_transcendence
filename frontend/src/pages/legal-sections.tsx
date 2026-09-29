import { useTranslation } from "react-i18next";

type Section = {
  heading: string;
  body: string;
};

type LegalSectionsProps = {
  namespaceKey: "privacy" | "terms";
};

/* Privacy and Terms have the same shape, so they share one renderer and differ
   only by their key in legal.json. */
export function LegalSections({ namespaceKey }: LegalSectionsProps) {
  const { t } = useTranslation("legal");

  /* returnObjects gives the array itself instead of a string. */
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
