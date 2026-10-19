import type { InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

export function Input({ label, error, hint, className = "", ...rest }: InputProps) {
  const border = error ? "border-danger" : "border-line";

  const field = [
    "h-11 w-full rounded-field border bg-surface px-3",
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
    "disabled:opacity-50 disabled:cursor-not-allowed",
    "read-only:bg-sand read-only:text-muted",
    border,
    className,
  ].join(" ");

  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-ink">{label}</span>

      {/* aria-invalid tells screen readers the field is wrong, not only the colour. */}
      <input className={field} aria-invalid={error ? true : undefined} {...rest} />

      {/* Like Textarea: the hint makes room for the error when there is one. */}
      {error ? (
        <span className="block text-sm text-danger">{error}</span>
      ) : (
        hint && <span className="block text-sm text-muted">{hint}</span>
      )}
    </label>
  );
}
