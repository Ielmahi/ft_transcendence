import { useCallback } from "react";
import i18n, { type Locale } from "../../i18n";
import { updateMe } from "../api/users";
import { useAuth } from "../auth/AuthProvider";

export function useChangeLanguage(): (locale: Locale) => Promise<void> {
  const { user, updateUser } = useAuth();

  return useCallback(
    async (locale: Locale) => {
      await i18n.changeLanguage(locale);
      if (!user || user.locale === locale) return;
      const { user: saved } = await updateMe({ locale });
      updateUser({ locale: saved.locale });
    },
    [user, updateUser],
  );
}
