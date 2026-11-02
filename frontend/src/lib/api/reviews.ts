import type { BookingReview } from "./bookings";
import { api } from "./client";
import { renamed, type ErrorDetail } from "./errors";

export const RATING_MIN = 1;
export const RATING_MAX = 5;
export const COMMENT_MAX = 1000;

export type NewReview = {
  rating: number;
  comment: string | null;
};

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
