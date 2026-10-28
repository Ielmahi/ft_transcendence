import type { BookingReview } from "./bookings";
import { api } from "./client";
import { renamed, type ErrorDetail } from "./errors";

/* The reviews API (Oumaima): backend/src/modules/reviews, same limits as her
   route. A cleaner's reviews are read in providers.ts. */

export const RATING_MIN = 1;
export const RATING_MAX = 5;
export const COMMENT_MAX = 1000;

export type NewReview = {
  rating: number;
  comment: string | null;
};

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

/* POST /api/v1/bookings/:id/review — body { rating, comment? }
   201 { review } · 400 VALIDATION_FAILED · 403 NOT_CUSTOMER · 404 NOT_FOUND
   409 NOT_COMPLETED · 409 ALREADY_REVIEWED
   One review per booking: the real database enforces it with a unique
   constraint, so even two clicks at the same time can't make two. The
   cleaner's rating and review count change in the same transaction. */
export async function createReview(bookingId: string, input: NewReview): Promise<{ review: BookingReview }> {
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
