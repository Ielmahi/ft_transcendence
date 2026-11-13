import type { Role } from "./auth";
import { api } from "./client";
import { ApiError, renamed, type ErrorDetail } from "./errors";
import { cityLabel, type Page, type ServerCity } from "./providers";

export type BookingStatus = "requested" | "accepted" | "declined" | "completed" | "cancelled";

export const BOOKING_STATUSES: BookingStatus[] = ["requested", "accepted", "completed", "declined", "cancelled"];

type Locale = "fr" | "ar" | "en";

export type NewBooking = {
  providerId: string;
  address: string;
  scheduledAt: string;
  hours: number;
  notes?: string;
};

export type CreatedBooking = {
  id: string;
  status: BookingStatus;
  price: number;
};

export type Person = { id: string; fullName: string; avatarUrl: string | null };

export type Booking = {
  id: string;
  status: BookingStatus;
  provider: Person & { city: string; userId: string };
  customer: Person;
  address: string;
  scheduledAt: string;
  hours: number;
  notes?: string;
  price: number;
  createdAt: string;
};

export type BookingAction = "accept" | "decline" | "complete" | "cancel" | "review";

export type BookingTransition = Exclude<BookingAction, "review">;

export type BookingReview = { rating: number; comment: string | null; createdAt: string };

export type BookingDetail = {
  booking: Booking;
  as: Role;
  allowedActions: BookingAction[];
  review: BookingReview | null;
};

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

export type BookingList = Page<BookingSummary> & { counts: Record<BookingStatus, number> };

export const MIN_HOURS = 1;
export const MAX_HOURS = 8;
export const ADDRESS_MIN = 5;
export const ADDRESS_MAX = 200;
export const NOTES_MAX = 500;

type ServerPerson = { id: string; fullName: string; avatarPath: string | null };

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
    provider: { ...toPerson(b.provider.user), id: b.provider.id, userId: b.provider.user.id, city: city ? cityLabel(city, locale) : "" },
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

function rulesFor(status: BookingStatus, side: Role, reviewed: boolean): BookingAction[] {
  if (side === "customer") {
    if (status === "requested" || status === "accepted") return ["cancel"];
    return status === "completed" && !reviewed ? ["review"] : [];
  }
  if (status === "requested") return ["accept", "decline"];
  if (status === "accepted") return ["complete", "cancel"];
  return [];
}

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

function bookingPage(as: Role, status: BookingStatus, page: number, perPage: number): Promise<ServerList> {
  return api.get<ServerList>(
    `/bookings?${new URLSearchParams({ role: as, status, page: String(page), perPage: String(perPage) })}`,
  );
}

function toSummary(b: ServerBooking, as: Role): BookingSummary {
  return {
    id: b.id,
    status: b.status,
    scheduledAt: b.scheduledAt,
    hours: b.hours,
    price: Number(b.price),
    counterpart: as === "customer" ? { ...toPerson(b.provider.user), id: b.provider.id } : toPerson(b.customer),
    allowedActions: rulesFor(b.status, as, b.review !== null),
  };
}

export async function listBookings(query: BookingQuery): Promise<BookingList> {
  const [list, totals] = await Promise.all([
    bookingPage(query.as, query.status, query.page, query.perPage),
    Promise.all(
      BOOKING_STATUSES.filter((s) => s !== query.status).map(
        async (s) => [s, (await bookingPage(query.as, s, 1, 1)).total] as const,
      ),
    ),
  ]);

  const counts = Object.fromEntries([...totals, [query.status, list.total]]) as Record<BookingStatus, number>;
  const data = list.data.map((b) => toSummary(b, query.as));
  return { data, page: list.page, perPage: list.perPage, total: list.total, counts };
}

export const GROUP_LIMIT = 50;

export async function listBookingGroups(
  as: Role,
  statuses: BookingStatus[],
): Promise<{ data: BookingSummary[]; counts: Record<BookingStatus, number> }> {
  const pages = await Promise.all(
    BOOKING_STATUSES.map(async (s) => [s, await bookingPage(as, s, 1, statuses.includes(s) ? GROUP_LIMIT : 1)] as const),
  );
  const counts = Object.fromEntries(pages.map(([s, page]) => [s, page.total])) as Record<BookingStatus, number>;
  const data = pages
    .filter(([s]) => statuses.includes(s))
    .flatMap(([, page]) => page.data.map((b) => toSummary(b, as)));
  return { data, counts };
}

export async function countBookings(as: Role, status: BookingStatus): Promise<number> {
  return (await bookingPage(as, status, 1, 1)).total;
}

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

export async function runBookingAction(id: string, action: BookingTransition): Promise<{ status: BookingStatus }> {
  const booking = await api.post<ServerBooking>(`/bookings/${encodeURIComponent(id)}/${action}`);
  return { status: booking.status };
}
