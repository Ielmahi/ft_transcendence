const LOCALE_TAGS: Record<string, string> = {
  fr: "fr-MA",
  ar: "ar-MA",
  en: "en-GB",
};

function tag(language: string): string {
  return LOCALE_TAGS[language] ?? language;
}

export function formatDate(iso: string, language: string): string {
  return new Intl.DateTimeFormat(tag(language), { dateStyle: "long" }).format(new Date(iso));
}

export function formatMonthYear(iso: string, language: string): string {
  return new Intl.DateTimeFormat(tag(language), { month: "long", year: "numeric" }).format(
    new Date(iso),
  );
}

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

export function formatDayParts(date: Date, language: string): { weekday: string; day: string; month: string } {
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag(language), options).format(date);
  return { weekday: part({ weekday: "short" }), day: part({ day: "numeric" }), month: part({ month: "short" }) };
}

export function formatTime(iso: string, language: string): string {
  return new Intl.DateTimeFormat(tag(language), { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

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
