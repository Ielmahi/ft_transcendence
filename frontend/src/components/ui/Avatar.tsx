import { useTranslation } from "react-i18next";

type Size = "sm" | "md" | "lg" | "xl";

type AvatarProps = {
  name: string;
  src?: string | null;
  size?: Size;
  online?: boolean;
};

const sizes: Record<Size, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-12 w-12 text-sm",
  lg: "h-20 w-20 text-lg",
  xl: "h-28 w-28 text-3xl",
};

const dotSizes: Record<Size, string> = {
  sm: "h-2 w-2",
  md: "h-3 w-3",
  lg: "h-4 w-4",
  xl: "h-5 w-5",
};

/* "Fatima Zahra" -> "FZ". Shown when the user has no photo. */
function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase();
}

export function Avatar({ name, src, size = "md", online }: AvatarProps) {
  const { t } = useTranslation();
  const status = online ? t("common.online") : t("common.offline");

  return (
    <span className="relative inline-block shrink-0">
      {src ? (
        <img
          src={src}
          alt={name}
          className={`${sizes[size]} rounded-full object-cover border border-line`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`${sizes[size]} rounded-full border border-line bg-brand-50 text-brand-600 font-medium flex items-center justify-center`}
        >
          {initials(name)}
        </span>
      )}

      {/* The dot is a colour, so its meaning is also written: as a tooltip
          for the mouse, and as hidden text for screen readers. */}
      {online !== undefined && (
        <>
          <span
            title={status}
            aria-hidden="true"
            className={`${dotSizes[size]} absolute bottom-0 end-0 rounded-full border-2 border-surface ${
              online ? "bg-ok" : "bg-muted"
            }`}
          />
          <span className="sr-only">{status}</span>
        </>
      )}
    </span>
  );
}
