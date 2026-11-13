import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useToast } from "../../components/ui/Toast";
import { useAuth } from "../auth/AuthProvider";

export function useLogout(): () => Promise<void> {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  return useCallback(async () => {
    navigate("/");
    await logout();
    toast(t("auth.loggedOut"), "info");
  }, [logout, navigate, t, toast]);
}
