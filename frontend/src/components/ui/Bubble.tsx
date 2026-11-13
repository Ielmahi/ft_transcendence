import type { ReactNode } from "react";

type BubbleProps = {
  variant?: "muted" | "brand";
  tail?: boolean;
  failed?: boolean;
  className?: string;
  children: ReactNode;
};

export function Bubble({ variant = "muted", tail = false, failed = false, className = "", children }: BubbleProps) {
  const tone = variant === "brand" ? "bg-brand-600 text-on-brand" : "bg-sand text-ink";
  const corner = tail ? (variant === "brand" ? "rounded-ee-md" : "rounded-es-md") : "";

  return (
    <div
      className={[
        "w-fit max-w-full rounded-2xl px-3.5 py-2 text-[0.9375rem] leading-relaxed",
        tone,
        corner,
        failed ? "opacity-60 ring-1 ring-danger" : "",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}
