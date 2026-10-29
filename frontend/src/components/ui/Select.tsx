import type { SelectHTMLAttributes } from "react";
import { Icon } from "./Icon";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  error?: string;
};

export function Select({ label, error, className = "", children, ...rest }: SelectProps) {
  const border = error ? "border-danger" : "border-line";

  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-ink">{label}</span>

      <span className="relative block">
        <select
          aria-invalid={error ? true : undefined}
          className={[
            "h-11 w-full appearance-none rounded-field border bg-surface ps-3 pe-10",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
            "disabled:cursor-not-allowed disabled:opacity-50",
            border,
            className,
          ].join(" ")}
          {...rest}
        >
          {children}
        </select>

        <Icon
          name="chevronDown"
          className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        />
      </span>

      {error && <span className="block text-sm text-danger">{error}</span>}
    </label>
  );
}
