import { useTranslation } from "react-i18next";
import { Icon } from "./Icon";

/* Page numbers under a list. Matches the API's list shape: page + total pages. */

type PaginationProps = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

/* First, last, and the current page with its neighbours; gaps become "…".
   12 pages on page 6 -> [1, "gap", 5, 6, 7, "gap", 12] */
function pageList(page: number, total: number): (number | "gap")[] {
  const wanted = new Set([1, total, page - 1, page, page + 1]);
  const pages = [...wanted].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);

  const result: (number | "gap")[] = [];
  let previous: number | undefined;
  for (const p of pages) {
    if (previous !== undefined && p - previous > 1) result.push("gap");
    result.push(p);
    previous = p;
  }
  return result;
}

const itemBase =
  "flex h-9 min-w-9 items-center justify-center rounded-field px-2 text-sm " +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  const { t } = useTranslation();

  if (totalPages <= 1) return null;

  return (
    <nav aria-label={t("pagination.label")} className="flex items-center justify-center gap-1">
      <button
        type="button"
        disabled={page === 1}
        onClick={() => onPageChange(page - 1)}
        className={`${itemBase} text-ink hover:bg-sand disabled:opacity-40`}
      >
        {/* The arrow points forward; rotated, it points back. The Icon already
            mirrors it in Arabic, so "back" stays correct in both directions. */}
        <Icon name="arrow" className="h-4 w-4 rotate-180" label={t("pagination.previous")} />
      </button>

      {pageList(page, totalPages).map((item, index) =>
        item === "gap" ? (
          <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-muted">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPageChange(item)}
            aria-current={item === page ? "page" : undefined}
            aria-label={t("pagination.page", { page: item })}
            className={
              item === page
                ? `${itemBase} bg-brand-600 font-medium text-white`
                : `${itemBase} text-ink hover:bg-sand`
            }
          >
            {item}
          </button>
        ),
      )}

      <button
        type="button"
        disabled={page === totalPages}
        onClick={() => onPageChange(page + 1)}
        className={`${itemBase} text-ink hover:bg-sand disabled:opacity-40`}
      >
        <Icon name="arrow" className="h-4 w-4" label={t("pagination.next")} />
      </button>
    </nav>
  );
}
