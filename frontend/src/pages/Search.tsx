import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { CleanerCard } from "../components/provider/CleanerCard";
import { CleanerCardSkeleton } from "../components/provider/CleanerCardSkeleton";
import { Button } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { Pagination } from "../components/ui/Pagination";
import { Select } from "../components/ui/Select";
import {
  searchProviders,
  type CleanerSummary,
  type Page,
  type ProviderFilters,
  type ProviderSort,
} from "../lib/api/providers";
import { useToast } from "../components/ui/Toast";
import { ApiError } from "../lib/api/errors";
import { sendFriendRequest } from "../lib/api/friends";
import { useAuth } from "../lib/auth/AuthProvider";
import { useCities } from "../lib/hooks/useCities";
import { useFriendLinks } from "../lib/hooks/useFriendLinks";
import { usePageTitle } from "../lib/hooks/usePageTitle";

const PER_PAGE = 12;
const SORTS: ProviderSort[] = ["rating", "price_asc", "price_desc"];
const MAX_RATES = [50, 60, 70];
const MIN_RATINGS = [3, 4, 4.5];

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "done"; result: Page<CleanerSummary> };

function readFilters(params: URLSearchParams): ProviderFilters {
  const number = (key: string) => {
    const value = Number(params.get(key));
    return params.has(key) && Number.isFinite(value) ? value : undefined;
  };
  const sort = params.get("sort") as ProviderSort;

  return {
    city: params.get("city") || undefined,
    maxRate: number("maxRate"),
    minRating: number("minRating"),
    available: params.get("available") === "1",
    sort: SORTS.includes(sort) ? sort : "rating",
    page: Math.max(1, number("page") ?? 1),
    perPage: PER_PAGE,
  };
}

export function Search() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const cities = useCities();
  const { user: me } = useAuth();
  const toast = useToast();
  const isCustomer = me?.role === "customer";
  const { links, mark } = useFriendLinks(isCustomer);

  async function addFriend(userId: string, name: string) {
    try {
      const { status } = await sendFriendRequest(userId);
      mark(userId, status === "accepted" ? "friends" : "pending");
      toast(t(status === "accepted" ? "friends.toast.accepted" : "friends.toast.sent", { name }), "success");
    } catch (error) {
      if (error instanceof ApiError && error.code === "FRIENDSHIP_ROLE_NOT_ALLOWED") {
        toast(t("errors.FRIENDSHIP_ROLE_NOT_ALLOWED"), "error");
      } else {
        toast(t("friends.toast.failed"), "error");
      }
    }
  }
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const query = params.toString();
  const filters = useMemo(() => readFilters(new URLSearchParams(query)), [query]);
  const locale = i18n.language as "fr" | "ar" | "en";
  usePageTitle(t("search.title"));

  useEffect(() => {
    let current = true;
    setState({ status: "loading" });
    searchProviders(filters, locale).then(
      (result) => current && setState({ status: "done", result }),
      () => current && setState({ status: "error" }),
    );
    return () => {
      current = false;
    };
  }, [filters, locale, attempt]);

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  }

  function goToPage(page: number) {
    setFilter("page", String(page));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const clearFilters = () => setParams({});
  const hasFilters = query.replace(/(^|&)(sort|page)=[^&]*/g, "") !== "";

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl font-semibold tracking-tight">{t("search.title")}</h1>
      <p className="mt-2 text-muted">{t("search.subtitle")}</p>

      <Button
        variant="secondary"
        size="sm"
        aria-expanded={filtersOpen}
        aria-controls="search-filters"
        onClick={() => setFiltersOpen((open) => !open)}
        className="mt-6 lg:hidden"
      >
        <Icon name="settings" className="h-4 w-4" />
        {t("search.filters.toggle")}
        {hasFilters && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-600" />}
        <Icon name="chevronDown" className={`h-4 w-4 transition-transform ${filtersOpen ? "rotate-180" : ""}`} />
      </Button>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8 lg:mt-10 lg:grid-cols-[16rem_1fr]">
        <aside
          id="search-filters"
          className={`h-fit space-y-5 rounded-card border border-line bg-surface p-5 lg:sticky lg:top-24 lg:block ${
            filtersOpen ? "block" : "hidden"
          }`}
        >
          <Select
            label={t("search.filters.city")}
            value={filters.city ?? ""}
            onChange={(e) => setFilter("city", e.target.value)}
          >
            <option value="">{t("search.filters.allCities")}</option>
            {cities.map((city) => (
              <option key={city.slug} value={city.slug}>
                {city.name}
              </option>
            ))}
          </Select>

          <Select
            label={t("search.filters.maxRate")}
            value={filters.maxRate ?? ""}
            onChange={(e) => setFilter("maxRate", e.target.value)}
          >
            <option value="">{t("search.filters.anyRate")}</option>
            {MAX_RATES.map((rate) => (
              <option key={rate} value={rate}>
                {t("search.filters.upTo", { rate })}
              </option>
            ))}
          </Select>

          <Select
            label={t("search.filters.minRating")}
            value={filters.minRating ?? ""}
            onChange={(e) => setFilter("minRating", e.target.value)}
          >
            <option value="">{t("search.filters.anyRating")}</option>
            {MIN_RATINGS.map((rating) => (
              <option key={rating} value={rating}>
                {t("search.filters.atLeast", { rating })}
              </option>
            ))}
          </Select>

          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={filters.available}
              onChange={(e) => setFilter("available", e.target.checked ? "1" : "")}
              className="h-4 w-4 accent-brand-600"
            />
            {t("search.filters.available")}
          </label>

          {hasFilters && (
            <Button variant="ghost" size="sm" fullWidth onClick={clearFilters}>
              {t("search.filters.clear")}
            </Button>
          )}
        </aside>

        <section>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <p aria-live="polite" className="text-sm text-muted">
              {state.status === "done" && t("search.count", { count: state.result.total })}
            </p>
            <div className="w-56">
              <Select
                label={t("search.sort.label")}
                value={filters.sort}
                onChange={(e) => setFilter("sort", e.target.value)}
              >
                {SORTS.map((sort) => (
                  <option key={sort} value={sort}>
                    {t(`search.sort.${sort}`)}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {state.status === "loading" && (
            <div role="status" className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              <span className="sr-only">{t("search.loading")}</span>
              {Array.from({ length: 6 }, (_, i) => (
                <CleanerCardSkeleton key={i} />
              ))}
            </div>
          )}

          {state.status === "error" && (
            <EmptyState
              icon="close"
              title={t("search.error.title")}
              message={t("search.error.message")}
              action={
                <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                  {t("search.error.retry")}
                </Button>
              }
            />
          )}

          {state.status === "done" && state.result.total === 0 && (
            <EmptyState
              title={t("search.empty.title")}
              message={t("search.empty.message")}
              action={
                hasFilters && (
                  <Button variant="secondary" size="sm" onClick={clearFilters}>
                    {t("search.filters.clear")}
                  </Button>
                )
              }
            />
          )}

          {state.status === "done" && state.result.total > 0 && (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {state.result.data.map((cleaner) => {
                  const userId = cleaner.userId;
                  const friend =
                    isCustomer && userId && userId !== me?.id
                      ? {
                          status: links.get(userId) ?? ("none" as const),
                          onAdd: () => addFriend(userId, cleaner.fullName),
                        }
                      : undefined;
                  return <CleanerCard key={cleaner.id} cleaner={cleaner} friend={friend} />;
                })}
              </div>

              <div className="mt-10">
                <Pagination
                  page={state.result.page}
                  totalPages={Math.ceil(state.result.total / state.result.perPage)}
                  onPageChange={goToPage}
                />
              </div>
            </>
          )}
        </section>
      </div>
    </Container>
  );
}
