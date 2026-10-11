import { Route, Routes } from "react-router";
import { AppShell } from "./layouts/AppShell";
import { BookingDetail } from "./pages/BookingDetail";
import { BookingRequest } from "./pages/BookingRequest";
import { CleanerProfile } from "./pages/CleanerProfile";
import { Landing } from "./pages/Landing";
import { NotFound } from "./pages/NotFound";
import { Privacy } from "./pages/Privacy";
import { Search } from "./pages/Search";
import { Terms } from "./pages/Terms";
import { UiKit } from "./pages/UiKit";

/* Address -> page. Every route is nested inside AppShell, so the header and
   footer are rendered once and the page appears in its <Outlet />. */

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Landing />} />
        <Route path="/cleaners" element={<Search />} />
        <Route path="/cleaners/:id" element={<CleanerProfile />} />
        <Route path="/cleaners/:id/book" element={<BookingRequest />} />
        <Route path="/bookings/:id" element={<BookingDetail />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/ui" element={<UiKit />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
