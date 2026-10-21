import { lazy, Suspense, type ComponentType } from "react";
import { Navigate, Route, Routes } from "react-router";
import { RequireAuth } from "./components/auth/RequireAuth";
import { AppShell } from "./layouts/AppShell";
import { PageFallback } from "./layouts/PageFallback";
import { ScrollToTop } from "./layouts/ScrollToTop";
import { useAuth } from "./lib/auth/AuthProvider";
import { Landing } from "./pages/Landing";

/* Each page is downloaded the first time it is opened, not with the home
   page: the first load stays small. The landing page is the exception, it is
   what most visitors open first. While a page downloads, the frame (header,
   footer) stays and a short placeholder shows (see PageFallback). */
function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(() => load().then((module) => ({ default: module[name] })));
}

const BookingDetail = page(() => import("./pages/BookingDetail"), "BookingDetail");
const BookingRequest = page(() => import("./pages/BookingRequest"), "BookingRequest");
const CleanerProfile = page(() => import("./pages/CleanerProfile"), "CleanerProfile");
const Contact = page(() => import("./pages/Contact"), "Contact");
const Friends = page(() => import("./pages/Friends"), "Friends");
const Dashboard = page(() => import("./pages/Dashboard"), "Dashboard");
const LeaveReview = page(() => import("./pages/LeaveReview"), "LeaveReview");
const Login = page(() => import("./pages/Login"), "Login");
const NotFound = page(() => import("./pages/NotFound"), "NotFound");
const Notifications = page(() => import("./pages/Notifications"), "Notifications");
const Onboarding = page(() => import("./pages/Onboarding"), "Onboarding");
const Privacy = page(() => import("./pages/Privacy"), "Privacy");
const Register = page(() => import("./pages/Register"), "Register");
const Search = page(() => import("./pages/Search"), "Search");
const Settings = page(() => import("./pages/Settings"), "Settings");
const Terms = page(() => import("./pages/Terms"), "Terms");
const UiKit = page(() => import("./pages/UiKit"), "UiKit");
const UserProfile = page(() => import("./pages/UserProfile"), "UserProfile");

/* Address -> page. Routes nested inside AppShell share the header and footer
   (the page appears in its <Outlet />). Login and register have their own
   full-screen layout.
   Routes inside RequireAuth ask a guest to log in first. */

export function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route
          path="/login"
          element={
            <Suspense fallback={<PageFallback />}>
              <Login />
            </Suspense>
          }
        />
        <Route
          path="/register"
          element={
            <Suspense fallback={<PageFallback />}>
              <Register />
            </Suspense>
          }
        />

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
