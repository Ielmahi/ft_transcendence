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

/* { weekday: "lun.", day: "20", month: "oct." }: the three lines of a day in
   the booking form's day picker. */
export function formatDayParts(date: Date, language: string): { weekday: string; day: string; month: string } {
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag(language), options).format(date);
  return { weekday: part({ weekday: "short" }), day: part({ day: "numeric" }), month: part({ month: "short" }) };
}

/* "10:05" — a chat message's time */
export function formatTime(iso: string, language: string): string {
  return new Intl.DateTimeFormat(tag(language), { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/* "Today", "Yesterday" or "12 October 2026": the separators between days in
   a conversation. Uses Intl's own words, so it's translated for free. */
export function formatDay(iso: string, language: string): string {
  const day = new Date(iso);
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOf(new Date()) - startOf(day)) / 86_400_000);
  if (diff === 0 || diff === 1) {
    const words = new Intl.RelativeTimeFormat(tag(language), { numeric: "auto" }).format(-diff, "day");
    return words.charAt(0).toLocaleUpperCase(tag(language)) + words.slice(1);
  }
  return formatDate(iso, language);
}

/* "5 minutes ago", "yesterday", "3 days ago": how recent a notification is.
   Older than a week: the date itself. */
export function formatRelative(iso: string, language: string): string {
  const seconds = Math.round((Date.parse(iso) - Date.now()) / 1000);
  const words = new Intl.RelativeTimeFormat(tag(language), { numeric: "auto" });
  const abs = Math.abs(seconds);
  if (abs < 60) return words.format(0, "second");
  if (abs < 3600) return words.format(Math.round(seconds / 60), "minute");
  if (abs < 86_400) return words.format(Math.round(seconds / 3600), "hour");
  if (abs < 7 * 86_400) return words.format(Math.round(seconds / 86_400), "day");
  return formatDate(iso, language);
}
