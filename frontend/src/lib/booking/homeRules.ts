export type HomeSize = "studio" | "rooms2" | "rooms3" | "rooms4" | "house";
export type CleaningType = "regular" | "deep";

export const HOME_SIZES: HomeSize[] = ["studio", "rooms2", "rooms3", "rooms4", "house"];
export const CLEANING_TYPES: CleaningType[] = ["regular", "deep"];

export const MINIMUM_HOURS: Record<CleaningType, Record<HomeSize, number>> = {
  regular: { studio: 2, rooms2: 3, rooms3: 4, rooms4: 5, house: 6 },
  deep: { studio: 3, rooms2: 4, rooms3: 6, rooms4: 7, house: 8 },
};
