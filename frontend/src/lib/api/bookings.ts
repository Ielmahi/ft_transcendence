import { fakeUserById, fakeUserFromToken, type Role } from "./auth";
import { api } from "./client";
import { USE_FAKE_API } from "./config";
import { ApiError, renamed, type ErrorDetail } from "./errors";
import { fakeNotify } from "./notificationStore";
import {
  cityLabel,
  fakeCleanerCard,
  fakeProviderIdOf,
  fakeUserIdOfProvider,
  getProvider,
  type Page,
  type ServerCity,
} from "./providers";
import { readReviews } from "./reviewStore";
import { getAccessToken } from "./token";

/* The bookings API (Oumaima): real routes (backend/src/modules/bookings), or
   the in-browser fake when VITE_USE_FAKE_API=true (see config.ts). The
   screens see one shape; the real calls translate the server's into it. */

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

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* ---------------- fake data, removed once the API exists ---------------- */

/* What the fake "database" keeps for one booking: ids, the server joins
   the people. */
type StoredBooking = Omit<Booking, "provider" | "customer"> & { providerId: string; customerId: string };

/* Kept in localStorage, like the fake accounts: a client books, logs out,
   the cleaner logs in in the same browser and finds the request. */
const STORAGE_KEY = "m3allem.fakeBookings";

/* Clients who exist only in the demo bookings. */
const FAKE_CUSTOMERS: Record<string, string> = {
  "c-sara": "Sara Mernissi",
  "c-adil": "Adil Kabbaj",
  "c-rim": "Rim Tahiri",
};

/* Demo bookings. The demo client (Nadia) has one of each status; the demo
   cleaner (Fatima, cleaner "1") has two requests waiting for an answer. */
const DEMO_BOOKINGS: StoredBooking[] = [
  demo("demo-accepted", "accepted", "1", "u-customer", 3, 4),
  demo("demo-completed", "completed", "3", "u-customer", -5, 6),
  demo("demo-declined", "declined", "2", "u-customer", 2, 3),
  demo("demo-request-1", "requested", "1", "c-sara", 2, 3),
  demo("demo-request-2", "requested", "1", "c-adil", 5, 5),
  demo("demo-done-1", "completed", "1", "c-rim", -9, 4),
];

function demo(
  id: string,
  status: BookingStatus,
  providerId: string,
  customerId: string,
  inDays: number,
  hours: number,
): StoredBooking {
  const day = new Date();
  day.setDate(day.getDate() + inDays);
  day.setHours(10, 0, 0, 0);
  return {
    id,
    status,
    providerId,
    customerId,
    address: "12 rue Ibn Battouta, appartement 4, Maârif",
    scheduledAt: day.toISOString(),
    hours,
    notes: "3 pièces · Ménage régulier\nLe code de la porte est 1234.",
    price: hours * 60,
    createdAt: new Date(day.getTime() - 7 * 24 * 3600 * 1000).toISOString(),
  };
}

/* Storage can be missing or full (private mode): the fake then simply
   forgets, it never crashes the page. */
function readSaved(): StoredBooking[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* nothing to do: the booking just won't survive a refresh */
  }
}

/* Who is asking, as the server reads it from the access token. */
type Viewer = { userId: string; role: Role; providerId: string | null };

function viewer(): Viewer {
  const user = fakeUserFromToken(getAccessToken());
  if (!user) throw new ApiError(401, "UNAUTHORIZED");
  return { userId: user.id, role: user.role, providerId: user.role === "provider" ? fakeProviderIdOf(user.id) : null };
}

/* The viewer's side of this booking, or null when it isn't theirs. */
function sideOf(booking: StoredBooking, me: Viewer): Role | null {
  if (me.role === "customer" && booking.customerId === me.userId) return "customer";
  if (me.role === "provider" && me.providerId !== null && booking.providerId === me.providerId) return "provider";
  return null;
}

function actionsFor(booking: StoredBooking, side: Role): BookingAction[] {
  return rulesFor(booking.status, side, reviewOf(booking.id) !== null);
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

export function reviewOf(bookingId: string): BookingReview | null {
  const review = readReviews().find((r) => r.bookingId === bookingId);
  return review ? { rating: review.rating, comment: review.comment, createdAt: review.createdAt } : null;
}

/* Fake only, for the reviews fake: a booking and who is asking. */
export function fakeBookingFor(id: string): { booking: StoredBooking; side: Role | null } | null {
  const booking = readStore().find((b) => b.id === id);
  return booking ? { booking, side: sideOf(booking, viewer()) } : null;
}

/* Fake only, for the conversation list: every booking of this user, with their side. */
export function fakeBookingsOf(userId: string): { booking: StoredBooking; side: Role }[] {
  const me = viewer();
  if (me.userId !== userId) return [];
  return readStore().flatMap((booking) => {
    const side = sideOf(booking, me);
    return side ? [{ booking, side }] : [];
  });
}

export function fakeCustomerOf(id: string): Person {
  return customerOf(id);
}

/* Fake only: the demo clients that exist only in bookings (Sara, Adil…). */
export function fakeDemoCustomer(id: string): Person | null {
  const name = FAKE_CUSTOMERS[id];
  return name ? { id, fullName: name, avatarUrl: null } : null;
}

function customerOf(id: string): Person {
  const user = fakeUserById(id);
  return { id, fullName: user?.fullName ?? FAKE_CUSTOMERS[id] ?? "Client", avatarUrl: user?.avatarUrl ?? null };
}

function person({ id, fullName, avatarUrl }: Person): Person {
  return { id, fullName, avatarUrl };
}

function providerOf(id: string, locale: Locale): Person & { city: string } {
  return fakeCleanerCard(id, locale) ?? { id, fullName: "—", avatarUrl: null, city: "" };
}

/* ---------------- the fake endpoints ---------------- */

/* POST /api/v1/bookings
   201 { booking: { id, status: "requested", price } }
   400 VALIDATION_FAILED with details[] · 403 NOT_CUSTOMER · 404 PROVIDER_NOT_FOUND · 409 PROVIDER_UNAVAILABLE

   The fake re-checks everything, like the real server will: the browser's
   checks are a convenience, the server's are the ones that count. */
async function fakeCreateBooking(input: NewBooking): Promise<CreatedBooking> {
  const me = viewer();
  const provider = await getProvider(input.providerId, "en").catch(() => null);
  await wait(800);

  if (me.role !== "customer") throw new ApiError(403, "NOT_CUSTOMER");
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
    customerId: me.userId,
    address,
    scheduledAt: input.scheduledAt,
    hours: input.hours,
    notes: input.notes,
    price: input.hours * provider.hourlyRate,
    createdAt: new Date().toISOString(),
  };
  saveToStore(stored);
  fakeNotify(fakeUserIdOfProvider(provider.id), "booking_requested", {
    bookingId: stored.id,
    customerId: me.userId,
    actorName: customerOf(me.userId).fullName,
  });

  return { id: stored.id, status: stored.status, price: stored.price };
}

/* GET /api/v1/bookings?as=customer|provider&status=&page=&perPage=
   200 { data, page, perPage, total, counts } · 400 BAD_PARAMS
   One endpoint for both dashboards; as= picks the side. */
async function fakeListBookings(query: BookingQuery): Promise<BookingList> {
  await wait(500);
  const me = viewer();
  if (query.as !== me.role) throw new ApiError(400, "BAD_PARAMS");

  const mine = readStore().filter((b) => sideOf(b, me) === query.as);

  const counts = Object.fromEntries(BOOKING_STATUSES.map((s) => [s, 0])) as Record<BookingStatus, number>;
  for (const b of mine) counts[b.status] += 1;

  /* What's coming: soonest first. What's over: most recent first. */
  const upcoming = query.status === "requested" || query.status === "accepted";
  const rows = mine
    .filter((b) => b.status === query.status)
    .sort((a, b) => (upcoming ? 1 : -1) * (Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt)));

  const start = (query.page - 1) * query.perPage;
  const data = rows.slice(start, start + query.perPage).map((b) => ({
    id: b.id,
    status: b.status,
    scheduledAt: b.scheduledAt,
    hours: b.hours,
    price: b.price,
    counterpart: person(query.as === "customer" ? providerOf(b.providerId, "en") : customerOf(b.customerId)),
    allowedActions: actionsFor(b, query.as),
  }));

  return { data, page: query.page, perPage: query.perPage, total: rows.length, counts };
}

/* GET /api/v1/bookings/:id
   200 { booking, as, allowedActions } · 404 NOT_FOUND
   Someone else's booking also answers 404, not 403: a stranger can't even
   learn that this booking id exists. */
async function fakeGetBooking(id: string, locale: Locale): Promise<BookingDetail> {
  await wait(400);
  const me = viewer();
  const stored = readStore().find((b) => b.id === id);
  const side = stored ? sideOf(stored, me) : null;
  if (!stored || !side) throw new ApiError(404, "NOT_FOUND", "Booking not found");

  const { providerId, customerId, ...rest } = stored;
  return {
    booking: { ...rest, provider: providerOf(providerId, locale), customer: customerOf(customerId) },
    as: side,
    allowedActions: actionsFor(stored, side),
    review: reviewOf(stored.id),
  };
}

const NEXT_STATUS: Record<BookingTransition, BookingStatus> = {
  accept: "accepted",
  decline: "declined",
  complete: "completed",
  cancel: "cancelled",
};

/* POST /api/v1/bookings/:id/accept | decline | complete | cancel
   200 { booking: { status } } · 404 NOT_FOUND · 409 INVALID_TRANSITION
   The real server updates "where status = the expected one", so two clicks
   (or the client cancelling while the cleaner accepts) can't both win. */
async function fakeRunBookingAction(id: string, action: BookingTransition): Promise<{ status: BookingStatus }> {
  await wait(600);
  const me = viewer();
  const stored = readStore().find((b) => b.id === id);
  const side = stored ? sideOf(stored, me) : null;
  if (!stored || !side) throw new ApiError(404, "NOT_FOUND");
  if (!actionsFor(stored, side).includes(action)) throw new ApiError(409, "INVALID_TRANSITION");

  const status = NEXT_STATUS[action];
  saveToStore({ ...stored, status });

  /* The other side is told: booking_accepted, booking_cancelled… */
  const actorName =
    side === "customer" ? customerOf(stored.customerId).fullName : providerOf(stored.providerId, "en").fullName;
  fakeNotify(side === "customer" ? fakeUserIdOfProvider(stored.providerId) : stored.customerId, `booking_${status}`, {
    bookingId: stored.id,
    actorId: me.userId,
    actorName,
  });
  return { status };
}

/* Fake only, for the chat and reviews fakes: the account of the other
   person on a booking. */
export function fakeOtherParticipant(booking: StoredBooking, side: Role): string | null {
  return side === "customer" ? fakeUserIdOfProvider(booking.providerId) : booking.customerId;
}

/* ---------------- the real endpoints (Oumaima) ---------------- */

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

/* POST /api/v1/bookings
   201 the new booking · 400 VALIDATION_FAILED · 403 FORBIDDEN (a cleaner)
   404 PROVIDER_NOT_FOUND · 409 PROVIDER_UNAVAILABLE */
export async function createBooking(input: NewBooking): Promise<CreatedBooking> {
  if (USE_FAKE_API) return fakeCreateBooking(input);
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
  if (USE_FAKE_API) return fakeListBookings(query);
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
  if (USE_FAKE_API) return fakeGetBooking(id, locale);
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
  if (USE_FAKE_API) return fakeRunBookingAction(id, action);
  const booking = await api.post<ServerBooking>(`/bookings/${encodeURIComponent(id)}/${action}`);
  return { status: booking.status };
}
