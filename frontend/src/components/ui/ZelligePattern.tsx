import { useId } from "react";

type ZelligePatternProps = {
  className?: string;
  size?: number;
};

export function ZelligePattern({ className = "", size = 56 }: ZelligePatternProps) {
  const id = `zellige-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg aria-hidden="true" focusable="false" className={`pointer-events-none ${className}`} width="100%" height="100%">
      <defs>
        <pattern id={id} width={size} height={size} viewBox="0 0 56 56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinejoin="round">
            <rect x="16" y="16" width="24" height="24" />
            <rect x="16" y="16" width="24" height="24" transform="rotate(45 28 28)" />
            <path d="M28 0v11M28 45v11M0 28h11M45 28h11" />
            <path d="M0 0l16 16M56 0L40 16M0 56l16-16M56 56L40 40" />
            <circle cx="28" cy="28" r="4" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
