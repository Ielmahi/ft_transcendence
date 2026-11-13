import type { TextareaHTMLAttributes } from "react";

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
  hint?: string;
};

export function Textarea({ label, error, hint, className = "", ...rest }: TextareaProps) {
  const border = error ? "border-danger" : "border-line hover:border-muted/40";

  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-ink">{label}</span>

      <textarea
        aria-invalid={error ? true : undefined}
        className={[
          "min-h-24 w-full resize-y rounded-field border bg-surface px-4 py-3 text-ink placeholder:text-muted transition-colors",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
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
