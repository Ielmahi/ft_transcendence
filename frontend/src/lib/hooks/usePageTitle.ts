import { useEffect } from "react";

const BRAND = "M3allem";

/* The browser tab's title for the page: "Find a cleaner · M3allem". Without
   a title (still loading), just the brand. Screen readers also announce it
   when the page changes, so each screen gets one. */
export function usePageTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${BRAND}` : `${BRAND}.ma`;
  }, [title]);
}
