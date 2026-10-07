import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { listCities, type City } from "../api/providers";

/* The list of cities, in the current language. Reloads when the language
   changes, since the API returns names in the caller's language. Used by every
   city picker, so they can never disagree. */
export function useCities(): City[] {
  const { i18n } = useTranslation();
  const [cities, setCities] = useState<City[]>([]);

  useEffect(() => {
    /* If the language changes again before this answer arrives, the old
       answer is ignored instead of overwriting the newer one. */
    let current = true;
    listCities(i18n.language as "fr" | "ar" | "en").then((list) => {
      if (current) setCities(list);
    });
    return () => {
      current = false;
    };
  }, [i18n.language]);

  return cities;
}
