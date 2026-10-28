import type { Role } from "./auth";
import { api } from "./client";
import { ApiError, renamed, type ErrorDetail } from "./errors";
import { cityLabel, type Page, type ServerCity } from "./providers";

/* The bookings API (Oumaima): backend/src/modules/bookings. The screens see
   one shape; these calls translate the server's into it. */

export type BookingStatus = "requested" | "accepted" | "declined" | "completed" | "cancelled";

export const BOOKING_STATUSES: BookingStatus[] = ["requested", "accepted", "completed", "declined", "cancelled"];

type Locale = "fr" | "ar" | "en";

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

export type Person = { id: string; fullName: string; avatarUrl: string | null };

export type Booking = {
  id: string;
  status: BookingStatus;
  provider: Person & { city: string };
  customer: Person;
  address: string;
  scheduledAt: string;
  hours: number;
  notes?: string;
  price: number;
  createdAt: string;
};

/* What the current user may do on this booking right now. The server decides
   from the status and who is asking, so the screens never copy those rules. */
export type BookingAction = "accept" | "decline" | "complete" | "cancel" | "review";

/* The actions that change the status; "review" has its own endpoint. */
export type BookingTransition = Exclude<BookingAction, "review">;

/* The client's review of a finished job, shown to both sides. */
export type BookingReview = { rating: number; comment: string | null; createdAt: string };

export type BookingDetail = {
  booking: Booking;
  /* Which side the viewer is on: the page shows the other person. */
  as: Role;
  allowedActions: BookingAction[];
  review: BookingReview | null;
};

/* One row of a dashboard: GET /bookings. counterpart is the other person:
   the cleaner for a client, the client for a cleaner. */
export type BookingSummary = {
  id: string;
  status: BookingStatus;
  scheduledAt: string;
  hours: number;
  price: number;
  counterpart: Person;
  allowedActions: BookingAction[];
};

export type BookingQuery = { as: Role; status: BookingStatus; page: number; perPage: number };

/* counts: how many bookings in each status, for the numbers on the tabs. */
export type BookingList = Page<BookingSummary> & { counts: Record<BookingStatus, number> };

export const MIN_HOURS = 1;
export const MAX_HOURS = 8;
export const ADDRESS_MIN = 5;
export const ADDRESS_MAX = 200;
export const NOTES_MAX = 500;

type ServerPerson = { id: string; fullName: string; avatarPath: string | null };

/* A booking as the server sends it (Prisma's rows): price is a Decimal, so a
   string in JSON. The detail puts the city on the provider, the list on the
   booking. */
type ServerBooking = {
  id: string;
  status: BookingStatus;
  address: string;
  scheduledAt: string;
  hours: number;
  notes: string | null;
  price: string | number;
  createdAt: string;
  customer: ServerPerson;
  provider: { id: string; city?: ServerCity; user: ServerPerson };
  city?: ServerCity;
  review: { rating: number; comment: string | null; createdAt: string } | null;
};

type ServerList = { data: ServerBooking[]; total: number; page: number; perPage: number };

function toPerson({ id, fullName, avatarPath }: ServerPerson): Person {
  return { id, fullName, avatarUrl: avatarPath ?? null };
}

function toBooking(b: ServerBooking, locale: Locale): Booking {
  const city = b.provider.city ?? b.city;
  return {
    id: b.id,
    status: b.status,
    provider: { ...toPerson(b.provider.user), id: b.provider.id, city: city ? cityLabel(city, locale) : "" },
    customer: toPerson(b.customer),
    address: b.address,
    scheduledAt: b.scheduledAt,
    hours: b.hours,
    notes: b.notes ?? undefined,
    price: Number(b.price),
    createdAt: b.createdAt,
  };
}

function toReview(review: ServerBooking["review"]): BookingReview | null {
  return review && { rating: review.rating, comment: review.comment, createdAt: review.createdAt };
}

/* The server's validation codes are Zod's (TOO_SMALL, TOO_BIG): the form
   translates ours, with the limits it shows. */
function bookingDetail(detail: ErrorDetail): ErrorDetail {
  if (detail.field === "address" && detail.code === "TOO_SMALL") {
    return { ...detail, code: "ADDRESS_TOO_SHORT", params: { min: ADDRESS_MIN } };
  }
  if (detail.field === "address" && detail.code === "TOO_BIG") {
    return { ...detail, code: "TOO_LONG", params: { max: ADDRESS_MAX } };
  }
  if (detail.field === "hours") {
    return { ...detail, code: "HOURS_OUT_OF_RANGE", params: { min: MIN_HOURS, max: MAX_HOURS } };
  }
  return detail;
}

/* The status rules, as the server applies them:
   - the client can cancel until the job is done, then review it once;
   - the cleaner accepts or declines a request, then completes or cancels. */
function rulesFor(status: BookingStatus, side: Role, reviewed: boolean): BookingAction[] {
  if (side === "customer") {
    if (status === "requested" || status === "accepted") return ["cancel"];
    return status === "completed" && !reviewed ? ["review"] : [];
  }
  if (status === "requested") return ["accept", "decline"];
  if (status === "accepted") return ["complete", "cancel"];
  return [];
}

/* POST /api/v1/bookings
   201 the new booking · 400 VALIDATION_FAILED · 403 FORBIDDEN (a cleaner)
   404 PROVIDER_NOT_FOUND · 409 PROVIDER_UNAVAILABLE */
export async function createBooking(input: NewBooking): Promise<CreatedBooking> {
  try {
    const booking = await api.post<ServerBooking>("/bookings", {
      providerId: input.providerId,
      address: input.address.trim(),
      scheduledAt: input.scheduledAt,
      hours: input.hours,
      ...(input.notes && { notes: input.notes }),
    });
    return { id: booking.id, status: booking.status, price: Number(booking.price) };
  } catch (error) {
    throw renamed(error, { FORBIDDEN: "NOT_CUSTOMER" }, bookingDetail);
  }
}

/* GET /api/v1/bookings?role=customer|provider&status=&page=&perPage=
   200 { data, total, page, perPage, totalPages }, latest date first.
   The server sends neither the counts per status nor the actions per row:
   one small request per status gives its total, and the row actions come
   from the same rules as the server's (it still checks each one). */
export async function listBookings(query: BookingQuery): Promise<BookingList> {
  const pageOf = (status: BookingStatus, page: number, perPage: number) =>
    api.get<ServerList>(
      `/bookings?${new URLSearchParams({ role: query.as, status, page: String(page), perPage: String(perPage) })}`,
    );
  const [list, totals] = await Promise.all([
    pageOf(query.status, query.page, query.perPage),
    Promise.all(
      BOOKING_STATUSES.filter((s) => s !== query.status).map(async (s) => [s, (await pageOf(s, 1, 1)).total] as const),
    ),
  ]);

  const counts = Object.fromEntries([...totals, [query.status, list.total]]) as Record<BookingStatus, number>;
  const data = list.data.map((b) => ({
    id: b.id,
    status: b.status,
    scheduledAt: b.scheduledAt,
    hours: b.hours,
    price: Number(b.price),
    counterpart: query.as === "customer" ? { ...toPerson(b.provider.user), id: b.provider.id } : toPerson(b.customer),
    allowedActions: rulesFor(b.status, query.as, b.review !== null),
  }));
  return { data, page: list.page, perPage: list.perPage, total: list.total, counts };
}

/* GET /api/v1/bookings/:id
   200 { booking, as, allowedActions, review } · 403 FORBIDDEN · 404 NOT_FOUND
   Someone else's booking, or a malformed id, is shown as "not found" too. */
export async function getBooking(id: string, locale: Locale): Promise<BookingDetail> {
  try {
    const detail = await api.get<{
      booking: ServerBooking;
      as: Role;
      allowedActions: BookingAction[];
      review: ServerBooking["review"];
    }>(`/bookings/${encodeURIComponent(id)}`);
    return {
      booking: toBooking(detail.booking, locale),
      as: detail.as,
      allowedActions: detail.allowedActions,
      review: toReview(detail.review),
    };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 400)) {
      throw new ApiError(404, "NOT_FOUND", "Booking not found");
    }
    throw error;
  }
}

/* POST /api/v1/bookings/:id/accept | decline | complete | cancel
   200 the updated booking · 403 FORBIDDEN · 404 NOT_FOUND · 409 INVALID_TRANSITION */
export async function runBookingAction(id: string, action: BookingTransition): Promise<{ status: BookingStatus }> {
  const booking = await api.post<ServerBooking>(`/bookings/${encodeURIComponent(id)}/${action}`);
  return { status: booking.status };
}
