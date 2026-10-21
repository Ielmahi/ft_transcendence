import { useEffect } from "react";
import { useLocation } from "react-router";

/* A new page starts at the top. The browser only does this for full page
   loads; in a single-page app we do it ourselves. Only the path counts, so
   changing a search filter (?city=) doesn't jump the page.
   A link with a #hash (footer: "How it works", "FAQ") goes to that section
   instead. Coming from another page, the section isn't on screen yet when
   this runs, so it is looked for again on the next frames (up to ~half a
   second). location.key changes on every click, so clicking the same link
   twice scrolls again. */
export function ScrollToTop() {
  const { pathname, hash, key } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }
    let frame = 0;
    let tries = 0;
    const find = () => {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      else if (tries++ < 30) frame = requestAnimationFrame(find);
    };
    find();
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash, key]);

  return null;
}
