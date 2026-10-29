import { useTranslation } from "react-i18next";
import { Link, Navigate, Outlet, useLocation } from "react-router";
import type { Role } from "../../lib/api/auth";
import { useAuth } from "../../lib/auth/AuthProvider";
import { buttonClasses } from "../ui/Button";
import { Container } from "../ui/Container";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";

export function RequireAuth({ role }: { role?: Role }) {
  const { status, user } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  if (status === "loading") {
    return (
      <Container className="py-10">
        <div role="status" className="space-y-4">
          <span className="sr-only">{t("search.loading")}</span>
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-96 w-full rounded-card" />
        </div>
      </Container>
    );
  }

  if (status === "guest") {
    const next = location.pathname + location.search;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  if (role && user?.role !== role) {
    return (
      <Container className="py-20">
        <EmptyState
          icon="user"
          title={t(`auth.wrongRole.${role}.title`)}
          message={t(`auth.wrongRole.${role}.message`)}
          action={
            <Link to="/" className={buttonClasses({ variant: "secondary", size: "sm" })}>
              {t("notFound.back")}
            </Link>
          }
        />
      </Container>
    );
  }

  return <Outlet />;
}
