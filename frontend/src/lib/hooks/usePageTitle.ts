import { useEffect } from "react";

const BRAND = "M3allem";

export function usePageTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${BRAND}` : `${BRAND}.ma`;
  }, [title]);
}
