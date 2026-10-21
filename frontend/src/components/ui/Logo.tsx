import { useTranslation } from "react-i18next";

/* The brand: a house with a zellige star and a sparkle, then the name.
   Redrawn in SVG from the logo image, so it stays sharp at any size, has no
   white box around it, and takes the brand colours from the tokens.
   public/favicon.svg is the same drawing with the colours written in. */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="4 2 57 57" aria-hidden="true" className={className}>
      <g
        fill="none"
        strokeWidth={5.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-brand-600 group-data-[hero=true]/header:stroke-white"
      >
        <path d="M7.7 29 32.1 12.1 56.9 29.4" />
        <path d="M14.2 33.5V49.9a5 5 0 0 0 5 5H44.8a5 5 0 0 0 5-5V33.5" />
      </g>
      <rect x="51.7" y="17.9" width="6" height="11" rx="1.2" className="fill-brand-600 group-data-[hero=true]/header:fill-white" />
      <g className="fill-brand-500">
        <rect x="23.35" y="28.65" width="17.5" height="17.5" />
        <rect x="23.35" y="28.65" width="17.5" height="17.5" transform="rotate(45 32.1 37.4)" />
        <path d="M51.3 3.2C52.1 7.7 53.4 9 57.9 9.9 53.4 10.8 52.1 12.1 51.3 16.6 50.5 12.1 49.2 10.8 44.7 9.9 49.2 9 50.5 7.7 51.3 3.2Z" />
      </g>
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  /* The brand name only: ".ma" is the web address, it stays in the tab
     title, the footer copyright and the legal pages. */
  const [name] = t("brand").split(".");

  return (
    <span dir="ltr" className={`inline-flex items-center gap-2 ${className}`}>
      {/* The sparkle sits above the roof, so the drawing's box is taller
          than the house: nudged up, the house itself lines up with the text. */}
      <LogoMark className="h-8 w-8 -translate-y-[9%]" />
      <span className="font-display text-xl font-semibold leading-none tracking-tight text-ink group-data-[hero=true]/header:text-white">
        {name}
      </span>
    </span>
  );
}
