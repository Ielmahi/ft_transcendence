import "./styles/tokens.css";
import "./i18n";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { ToastProvider } from "./components/ui/Toast";
import { AuthProvider } from "./lib/auth/AuthProvider";
import { NotificationsProvider } from "./lib/notifications/NotificationsProvider";
import { AppRoutes } from "./router.tsx";

try {
  localStorage.removeItem("m3allem.theme");
} catch {
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <NotificationsProvider>
            <AppRoutes />
          </NotificationsProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
