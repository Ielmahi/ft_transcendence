import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  children: ReactNode;
};

const base =
  "inline-flex items-center justify-center gap-2 rounded-field font-medium " +
  "transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 " +
  "disabled:opacity-50 disabled:cursor-not-allowed";

const variants: Record<Variant, string> = {
  primary: "bg-brand-600 text-white hover:bg-brand-700",
  secondary: "bg-surface text-ink border border-line hover:bg-sand",
  ghost: "bg-transparent text-brand-600 hover:bg-brand-50",
  /* Only for confirming something destructive (cancel, delete). */
  danger: "bg-danger text-white hover:bg-danger/90",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-5 text-base",
  lg: "h-13 px-7 text-lg",
};

/* Exported so a <Link> can look exactly like a button without duplicating
   these classes. Use it only when the action is a navigation; anything that
   performs an action stays a real <button>. */
export function buttonClasses(
  options: {
    variant?: Variant;
    size?: Size;
    fullWidth?: boolean;
    className?: string;
  } = {},
): string {
  const { variant = "primary", size = "md", fullWidth = false, className = "" } = options;

  return [base, variants[variant], sizes[size], fullWidth ? "w-full" : "", className]
    .join(" ")
    .trim();
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button className={buttonClasses({ variant, size, fullWidth, className })} {...rest}>
      {children}
    </button>
  );
}
