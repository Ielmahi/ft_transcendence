import { useTranslation } from "react-i18next";
import { Container } from "../components/ui/Container";
import { Skeleton } from "../components/ui/Skeleton";

/* Shown for the instant a page is being downloaded (pages load on first
   visit, see router.tsx): a title and a few lines in the page's place, so
   the screen never goes blank. */
export function PageFallback() {
  const { t } = useTranslation();

  return (
    <Container className="py-12">
      <div role="status" className="space-y-4">
        <span className="sr-only">{t("search.loading")}</span>
        <Skeleton className="h-10 w-2/3 max-w-md" />
        <Skeleton className="h-4 w-1/2 max-w-sm" />
        <Skeleton className="mt-8 h-40 w-full" />
      </div>
    </Container>
  );
}
