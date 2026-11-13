import type { InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

export function Input({ label, error, hint, className = "", ...rest }: InputProps) {
  const border = error ? "border-danger" : "border-line hover:border-muted/40";

  const field = [
    "h-12 w-full rounded-field border bg-surface px-4 text-ink placeholder:text-muted transition-colors",
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
    "disabled:opacity-50 disabled:cursor-not-allowed",
    "read-only:bg-sand read-only:text-muted",
    border,
    className,
  ].join(" ");

  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-ink">{label}</span>

      <input className={field} aria-invalid={error ? true : undefined} {...rest} />

      {error ? (
        <span className="block text-sm text-danger">{error}</span>
      ) : (
        hint && <span className="block text-sm text-muted">{hint}</span>
      )}
    </label>
  );
}
