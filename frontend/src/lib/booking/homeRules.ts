/* Shared by the booking form and the price simulator on the home page, so
   both always give the same hours.

   Customers don't know how long a cleaning takes, so they don't guess: two
   easy questions about the home set the duration. It is also the MINIMUM:
   a client can add hours, never book less than the home needs, so the
   cleaner is always paid for the real work. Payment happens directly after
   the job, for the time actually worked and never below this minimum.
   Rough figures from common practice, to tune with real bookings. */
export type HomeSize = "studio" | "rooms2" | "rooms3" | "rooms4" | "house";
export type CleaningType = "regular" | "deep";

export const HOME_SIZES: HomeSize[] = ["studio", "rooms2", "rooms3", "rooms4", "house"];
export const CLEANING_TYPES: CleaningType[] = ["regular", "deep"];

export const MINIMUM_HOURS: Record<CleaningType, Record<HomeSize, number>> = {
  regular: { studio: 2, rooms2: 3, rooms3: 4, rooms4: 5, house: 6 },
  deep: { studio: 3, rooms2: 4, rooms3: 6, rooms4: 7, house: 8 },
};
