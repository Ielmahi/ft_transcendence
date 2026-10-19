import { useEffect } from "react";
import { useLocation } from "react-router";

/* A new page starts at the top. The browser only does this for full page
   loads; in a single-page app we do it ourselves. Only the path counts, so
   changing a search filter (?city=) doesn't jump the page. */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
