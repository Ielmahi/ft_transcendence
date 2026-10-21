import { Navigate, Route, Routes } from "react-router";
import { RequireAuth } from "./components/auth/RequireAuth";
import { AppShell } from "./layouts/AppShell";
import { ScrollToTop } from "./layouts/ScrollToTop";
import { useAuth } from "./lib/auth/AuthProvider";
import { BookingDetail } from "./pages/BookingDetail";
import { BookingRequest } from "./pages/BookingRequest";
import { CleanerProfile } from "./pages/CleanerProfile";
import { Contact } from "./pages/Contact";
import { Friends } from "./pages/Friends";
import { Dashboard } from "./pages/Dashboard";
import { Landing } from "./pages/Landing";
import { LeaveReview } from "./pages/LeaveReview";
import { Login } from "./pages/Login";
import { NotFound } from "./pages/NotFound";
import { Notifications } from "./pages/Notifications";
import { Onboarding } from "./pages/Onboarding";
import { Privacy } from "./pages/Privacy";
import { Register } from "./pages/Register";
import { Search } from "./pages/Search";
import { Settings } from "./pages/Settings";
import { Terms } from "./pages/Terms";
import { UiKit } from "./pages/UiKit";
import { UserProfile } from "./pages/UserProfile";

/* Address -> page. Routes nested inside AppShell share the header and footer
   (the page appears in its <Outlet />). Login and register have their own
   full-screen layout.
   Routes inside RequireAuth ask a guest to log in first. */

export function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route element={<AppShell />}>
          <Route path="/" element={<Home />} />
          <Route path="/cleaners" element={<Search />} />
          <Route path="/cleaners/:id" element={<CleanerProfile />} />
          <Route path="/contact" element={<Contact />} />
          <Route element={<RequireAuth role="customer" />}>
            <Route path="/cleaners/:id/book" element={<BookingRequest />} />
            <Route path="/bookings/:id/review" element={<LeaveReview />} />
          </Route>
          <Route element={<RequireAuth role="provider" />}>
            <Route path="/onboarding" element={<Onboarding />} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/bookings/:id" element={<BookingDetail />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/users/:id" element={<UserProfile />} />
            <Route path="/friends" element={<Friends />} />
            <Route path="/notifications" element={<Notifications />} />
          </Route>
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/ui" element={<UiKit />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}

/* The landing page sells cleanings to clients. A cleaner's home is their
   jobs, so a logged-in cleaner goes straight there. */
function Home() {
  const { user } = useAuth();
  if (user?.role === "provider") return <Navigate to="/dashboard" replace />;
  return <Landing />;
}
