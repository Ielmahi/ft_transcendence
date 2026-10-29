import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { listCities, type City } from "../api/providers";

export function useCities(): City[] {
  const { i18n } = useTranslation();
  const [cities, setCities] = useState<City[]>([]);

  useEffect(() => {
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
