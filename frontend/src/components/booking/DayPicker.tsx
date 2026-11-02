import { useTranslation } from "react-i18next";
import { formatDayParts } from "../../lib/format";

type DayPickerProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  days?: number;
};

function localKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function DayPicker({ label, value, onChange, error, days = 14 }: DayPickerProps) {
  const { i18n } = useTranslation();
  const today = new Date();
  const dates = Array.from(
    { length: days },
    (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i),
  );

  return (
    <fieldset className="min-w-0 space-y-1" aria-invalid={error ? true : undefined}>
      <legend className="text-sm font-medium text-ink">{label}</legend>

      <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2 pt-1">
        {dates.map((date) => {
          const key = localKey(date);
          const { weekday, day, month } = formatDayParts(date, i18n.language);
          return (
            <label key={key} className="relative shrink-0 snap-start">
              <input
                type="radio"
                name="booking-day"
                value={key}
                checked={value === key}
                onChange={() => onChange(key)}
                className="peer sr-only"
              />
              <span
                className={[
                  "flex w-16 cursor-pointer flex-col items-center rounded-field border py-2 text-center transition-colors",
                  "peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500",
                  "peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white",
                  error ? "border-danger" : "border-line bg-surface hover:border-brand-600",
                ].join(" ")}
              >
                <span className="text-xs capitalize opacity-80">{weekday}</span>
                <span className="text-lg font-semibold leading-tight">{day}</span>
                <span className="text-xs opacity-80">{month}</span>
              </span>
            </label>
          );
        })}
      </div>

      {error && <span className="block text-sm text-danger">{error}</span>}
    </fieldset>
  );
}
