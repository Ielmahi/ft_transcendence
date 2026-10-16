import { useCallback } from "react";
import i18n, { type Locale } from "../../i18n";
import { updateMe } from "../api/users";
import { useAuth } from "../auth/AuthProvider";

/* Switches the app's language. For a logged-in user it is also saved on the
   account (PATCH /users/me), so the next login, on any device, opens in it.

   The switch happens first, the save after: the page never waits for the
   network. If the save fails the promise rejects, and the caller decides
   whether to say so (Settings does, the header doesn't). */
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
