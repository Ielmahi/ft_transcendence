import { fakeBookingFor, fakeCustomerOf, fakeOtherParticipant, reviewOf, type BookingReview } from "./bookings";
import { api } from "./client";
import { USE_FAKE_API } from "./config";
import { ApiError, renamed, type ErrorDetail } from "./errors";
import { fakeNotify } from "./notificationStore";
import { saveReview } from "./reviewStore";

/* The reviews API (Oumaima): her real route (backend/src/modules/reviews), or
   the in-browser fake when VITE_USE_FAKE_API=true (see config.ts). Same
   limits on both sides. A cleaner's reviews are read in providers.ts. */

export const RATING_MIN = 1;
export const RATING_MAX = 5;
export const COMMENT_MAX = 1000;

export type NewReview = {
  rating: number;
  comment: string | null;
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* POST /api/v1/bookings/:id/review — body { rating, comment? }
   201 { review } · 400 VALIDATION_FAILED · 403 NOT_CUSTOMER · 404 NOT_FOUND
   409 NOT_COMPLETED · 409 ALREADY_REVIEWED
   One review per booking: the real database enforces it with a unique
   constraint, so even two clicks at the same time can't make two. The
   cleaner's rating and review count change in the same transaction. */
async function fakeCreateReview(bookingId: string, input: NewReview): Promise<{ review: BookingReview }> {
  await wait(700);
  const found = fakeBookingFor(bookingId);
  if (!found || !found.side) throw new ApiError(404, "NOT_FOUND");

  const { booking, side } = found;
  if (side !== "customer") throw new ApiError(403, "NOT_CUSTOMER");
  if (booking.status !== "completed") throw new ApiError(409, "NOT_COMPLETED");
  if (reviewOf(bookingId)) throw new ApiError(409, "ALREADY_REVIEWED");

  const details: ErrorDetail[] = [];
  if (!Number.isInteger(input.rating) || input.rating < RATING_MIN || input.rating > RATING_MAX) {
    details.push({ field: "rating", code: "RATING_REQUIRED", message: "Choose from 1 to 5 stars." });
  }
  const comment = input.comment?.trim() || null;
  if (comment && comment.length > COMMENT_MAX) {
    details.push({
      field: "comment",
      code: "TOO_LONG",
      message: `At most ${COMMENT_MAX} characters.`,
      params: { max: COMMENT_MAX },
    });
  }
  if (details.length > 0) throw new ApiError(400, "VALIDATION_FAILED", "Some fields are invalid.", details);

  const customer = fakeCustomerOf(booking.customerId);
  const review = {
    id: crypto.randomUUID(),
    bookingId,
    providerId: booking.providerId,
    author: { fullName: customer.fullName, avatarUrl: customer.avatarUrl },
    rating: input.rating,
    comment,
    createdAt: new Date().toISOString(),
  };
  saveReview(review);
  fakeNotify(fakeOtherParticipant(booking, "customer"), "review_received", {
    bookingId,
    rating: review.rating,
    actorName: customer.fullName,
  });
  return { review: { rating: review.rating, comment: review.comment, createdAt: review.createdAt } };
}

/* Her codes, renamed to the ones the screens know; her field codes are Zod's
   (too_big, invalid_type), renamed to ours. */
const REVIEW_CODES: Record<string, string> = {
  BOOKING_NOT_COMPLETED: "NOT_COMPLETED",
  REVIEW_ALREADY_EXISTS: "ALREADY_REVIEWED",
  FORBIDDEN: "NOT_CUSTOMER",
};

function reviewDetail(detail: ErrorDetail): ErrorDetail {
  if (detail.field === "rating") return { ...detail, code: "RATING_REQUIRED" };
  if (detail.field === "comment" && detail.code.toUpperCase() === "TOO_BIG") {
    return { ...detail, code: "TOO_LONG", params: { max: COMMENT_MAX } };
  }
  return detail;
}

export async function createReview(bookingId: string, input: NewReview): Promise<{ review: BookingReview }> {
  if (USE_FAKE_API) return fakeCreateReview(bookingId, input);
  try {
    const review = await api.post<BookingReview>(`/bookings/${encodeURIComponent(bookingId)}/review`, {
      rating: input.rating,
      comment: input.comment?.trim() || null,
    });
    return { review: { rating: review.rating, comment: review.comment, createdAt: review.createdAt } };
  } catch (error) {
    throw renamed(error, REVIEW_CODES, reviewDetail);
  }
}
