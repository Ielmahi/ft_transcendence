import type { TextareaHTMLAttributes } from "react";

/* A multi-line field, styled and behaving like Input: label above, red border
   and message below when there is an error. */

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
  hint?: string;
};

export function Textarea({ label, error, hint, className = "", ...rest }: TextareaProps) {
  const border = error ? "border-danger" : "border-line";

  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-ink">{label}</span>

      <textarea
        aria-invalid={error ? true : undefined}
        className={[
          "min-h-24 w-full resize-y rounded-field border bg-surface px-3 py-2.5",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
          "disabled:cursor-not-allowed disabled:opacity-50",
          border,
          className,
        ].join(" ")}
        {...rest}
      />

      {error ? (
        <span className="block text-sm text-danger">{error}</span>
      ) : (
        hint && <span className="block text-sm text-muted">{hint}</span>
      )}
    </label>
  );
}
