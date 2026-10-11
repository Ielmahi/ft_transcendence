/* Locale-aware formatting, shared by every screen.

   Arabic uses "ar-MA": Morocco writes Arabic text with Western digits
   (12 octobre / 12 أكتوبر), while plain "ar" would switch to Eastern Arabic
   digits (١٢), which Moroccan users don't expect for dates and prices. */

const LOCALE_TAGS: Record<string, string> = {
  fr: "fr-MA",
  ar: "ar-MA",
  en: "en-GB",
};

function tag(language: string): string {
  return LOCALE_TAGS[language] ?? language;
}

/* "12 October 2026" / "12 octobre 2026" / "12 أكتوبر 2026" */
export function formatDate(iso: string, language: string): string {
  return new Intl.DateTimeFormat(tag(language), { dateStyle: "long" }).format(new Date(iso));
}

/* "October 2026" — used for "member since" */
export function formatMonthYear(iso: string, language: string): string {
  return new Intl.DateTimeFormat(tag(language), { month: "long", year: "numeric" }).format(
    new Date(iso),
  );
}

/* "Friday 12 October 2026, 10:00" — a booking's day and start time */
export function formatDateTime(iso: string, language: string): string {
  return new Intl.DateTimeFormat(tag(language), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
