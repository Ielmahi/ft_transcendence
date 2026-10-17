/* Fake only, removed once the API exists: the reviews clients leave, kept in
   localStorage. A module of its own because two fakes read it: bookings
   (was this job reviewed?) and providers (a cleaner's rating and reviews).
   On the real server this is the reviews table. */

export type StoredReview = {
  id: string;
  bookingId: string;
  providerId: string;
  /* The author as the server would join them: a copy, since the fake has
     no join. */
  author: { fullName: string; avatarUrl: string | null };
  rating: number; // 1 to 5
  comment: string | null;
  createdAt: string;
};

const STORAGE_KEY = "m3allem.fakeReviews";

/* One review already there, so the demo cleaner can see what a client's
   review looks like on a finished job. */
const DEMO_REVIEWS: StoredReview[] = [
  {
    id: "demo-review-1",
    bookingId: "demo-done-1",
    providerId: "1",
    author: { fullName: "Rim Tahiri", avatarUrl: null },
    rating: 5,
    comment: "Très soigneuse et ponctuelle. La cuisine n'a jamais été aussi propre.",
    createdAt: new Date(Date.now() - 8 * 86_400_000).toISOString(),
  },
];

export function readReviews(): StoredReview[] {
  try {
    return [...DEMO_REVIEWS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")];
  } catch {
    return [...DEMO_REVIEWS];
  }
}

export function saveReview(review: StoredReview): void {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...saved, review]));
  } catch {
    /* storage unavailable: the review won't survive a refresh */
  }
}
