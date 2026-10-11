import { ApiError, type ErrorDetail } from "./errors";
import { getProvider } from "./providers";

/* The bookings API, as the screens see it. Fake for now, in the shape of the
   blueprint contract; only these bodies change when the backend is wired. */

export type BookingStatus = "requested" | "accepted" | "declined" | "completed" | "cancelled";

export type NewBooking = {
  providerId: string;
  address: string;
  scheduledAt: string; // ISO date-time
  hours: number; // 1 to 8
  notes?: string;
};

export type CreatedBooking = {
  id: string;
  status: BookingStatus;
  price: number; // computed by the server: hours × the cleaner's hourly rate
};

export type Booking = {
  id: string;
  status: BookingStatus;
  provider: { id: string; fullName: string; avatarUrl?: string | null; city: string };
  address: string;
  scheduledAt: string;
  hours: number;
  notes?: string;
  price: number;
  createdAt: string;
};

/* What the current user may do on this booking right now. The server decides
   from the status and who is asking, so the screens never copy those rules. */
export type BookingAction = "cancel" | "complete";

export type BookingDetail = {
  booking: Booking;
  allowedActions: BookingAction[];
};

export const MIN_HOURS = 1;
export const MAX_HOURS = 8;
export const ADDRESS_MIN = 5;
export const ADDRESS_MAX = 200;
export const NOTES_MAX = 500;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* ---------------- fake data, removed once the API exists ---------------- */

/* What the fake "database" keeps for one booking. */
type StoredBooking = Omit<Booking, "provider"> & { providerId: string };

/* Kept in sessionStorage, so a booking survives a refresh (F5) and is gone
   when the tab is closed. Three demo bookings show the other statuses:
   open /bookings/demo-accepted, /bookings/demo-completed, /bookings/demo-declined. */
const STORAGE_KEY = "m3allem.fakeBookings";

const DEMO_BOOKINGS: StoredBooking[] = [
  demo("demo-accepted", "accepted", "1", 3, 4),
  demo("demo-completed", "completed", "3", -5, 6),
  demo("demo-declined", "declined", "2", 2, 3),
];

function demo(id: string, status: BookingStatus, providerId: string, inDays: number, hours: number): StoredBooking {
  const day = new Date();
  day.setDate(day.getDate() + inDays);
  day.setHours(10, 0, 0, 0);
  return {
    id,
    status,
    providerId,
    address: "12 rue Ibn Battouta, appartement 4, Maârif",
    scheduledAt: day.toISOString(),
    hours,
    notes: "3 pièces · Ménage régulier\nLe code de la porte est 1234.",
    price: hours * 60,
    createdAt: new Date(day.getTime() - 7 * 24 * 3600 * 1000).toISOString(),
  };
}

/* sessionStorage can be missing or full (private mode): the fake then simply
   forgets, it never crashes the page. */
function readSaved(): StoredBooking[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

/* A saved copy wins over the demo of the same id (a cancelled demo stays cancelled). */
function readStore(): StoredBooking[] {
  const saved = readSaved();
  return [...DEMO_BOOKINGS.filter((d) => !saved.some((b) => b.id === d.id)), ...saved];
}

function saveToStore(booking: StoredBooking): void {
  const next = [...readSaved().filter((b) => b.id !== booking.id), booking];
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* nothing to do: the booking just won't survive a refresh */
  }
}

/* POST /api/v1/bookings
   201 { booking: { id, status: "requested", price } }
   400 VALIDATION_FAILED with details[] · 404 PROVIDER_NOT_FOUND · 409 PROVIDER_UNAVAILABLE

   The fake re-checks everything, like the real server will: the browser's
   checks are a convenience, the server's are the ones that count. */
export async function createBooking(input: NewBooking): Promise<CreatedBooking> {
  const provider = await getProvider(input.providerId, "en").catch(() => null);
  await wait(800);

  if (!provider) throw new ApiError(404, "PROVIDER_NOT_FOUND");
  if (!provider.isAvailable) throw new ApiError(409, "PROVIDER_UNAVAILABLE");

  const details: ErrorDetail[] = [];
  const address = input.address.trim();
  if (address.length < ADDRESS_MIN) {
    details.push({
      field: "address",
      code: "ADDRESS_TOO_SHORT",
      message: "Address is too short.",
      params: { min: ADDRESS_MIN },
    });
  }
  if (!Number.isInteger(input.hours) || input.hours < MIN_HOURS || input.hours > MAX_HOURS) {
    details.push({
      field: "hours",
      code: "HOURS_OUT_OF_RANGE",
      message: "Hours must be between 1 and 8.",
      params: { min: MIN_HOURS, max: MAX_HOURS },
    });
  }
  if (Number.isNaN(Date.parse(input.scheduledAt)) || Date.parse(input.scheduledAt) <= Date.now()) {
    details.push({ field: "scheduledAt", code: "DATE_IN_PAST", message: "Pick a future date." });
  }
  if (details.length > 0) {
    throw new ApiError(400, "VALIDATION_FAILED", "Check the booking details.", details);
  }

  const stored: StoredBooking = {
    id: String(Date.now()),
    status: "requested",
    providerId: provider.id,
    address,
    scheduledAt: input.scheduledAt,
    hours: input.hours,
    notes: input.notes,
    price: input.hours * provider.hourlyRate,
    createdAt: new Date().toISOString(),
  };
  saveToStore(stored);

  return { id: stored.id, status: stored.status, price: stored.price };
}

/* GET /api/v1/bookings/:id
   200 { booking, allowedActions } · 404 NOT_FOUND · 403 NOT_PARTICIPANT */
export async function getBooking(id: string, locale: "fr" | "ar" | "en"): Promise<BookingDetail> {
  const stored = readStore().find((b) => b.id === id);
  if (!stored) {
    await wait(400);
    throw new ApiError(404, "NOT_FOUND", "Booking not found");
  }

  /* The server joins the cleaner; the fake reads it from the providers fake,
     in the current language so the city name is translated. */
  const { providerId, ...rest } = stored;
  const provider = await getProvider(providerId, locale);

  /* The customer's side of the rules: a booking can be cancelled until the
     job is done. */
  const open = stored.status === "requested" || stored.status === "accepted";

  return {
    booking: {
      ...rest,
      provider: {
        id: provider.id,
        fullName: provider.fullName,
        avatarUrl: provider.avatarUrl,
        city: provider.city,
      },
    },
    allowedActions: open ? ["cancel"] : [],
  };
}

/* POST /api/v1/bookings/:id/cancel
   200 { booking: { status: "cancelled" } } · 404 NOT_FOUND · 409 INVALID_TRANSITION */
export async function cancelBooking(id: string): Promise<void> {
  await wait(600);
  const stored = readStore().find((b) => b.id === id);
  if (!stored) throw new ApiError(404, "NOT_FOUND");
  if (stored.status !== "requested" && stored.status !== "accepted") {
    throw new ApiError(409, "INVALID_TRANSITION");
  }
  saveToStore({ ...stored, status: "cancelled" });
}
