/* The project's own icon set. Every icon is drawn on the same 24x24 grid with
   the same stroke, so they read as one family, and takes its colour from the
   surrounding text through currentColor. */

const PATHS = {
  search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "M21 21l-4.35-4.35"],
  pin: [
    "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z",
    "M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  ],
  calendar: [
    "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
    "M4 10h16M8 3v4M16 3v4",
  ],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  close: ["M6 6l12 12M18 6L6 18"],
  chat: ["M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"],
  bell: ["M6 10a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6H4c.5-.5 2-2 2-6z", "M10 20a2 2 0 0 0 4 0"],
  user: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5"],
  star: ["M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"],
  arrow: ["M5 12h14", "M13 6l6 6-6 6"],
  chevronDown: ["M6 9l6 6 6-6"],
  eye: ["M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
  eyeOff: [
    "M3 3l18 18",
    "M10.6 5.1A9.7 9.7 0 0 1 12 5c6 0 9.5 7 9.5 7a16.8 16.8 0 0 1-3 3.9",
    "M6.6 6.6C4 8.4 2.5 12 2.5 12S6 19 12 19c1.8 0 3.4-.6 4.8-1.4",
    "M9.9 9.9a3 3 0 0 0 4.2 4.2",
  ],
  globe: [
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    "M3 12h18",
    "M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z",
  ],
  menu: ["M4 7h16M4 12h16M4 17h16"],
  shield: ["M12 3l7 3v5.5c0 4.4-3 8.2-7 9.5-4-1.3-7-5.1-7-9.5V6l7-3z", "M9 12l2 2 4-4"],
  home: ["M4 11l8-7 8 7", "M6 9.5V20h12V9.5", "M10 20v-5h4v5"],
  users: [
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
    "M2.5 20c1-3.3 3.6-5 6.5-5s5.5 1.7 6.5 5",
    "M16 4.5a3.5 3.5 0 0 1 0 6.5",
    "M18 15c1.8.6 3 2.2 3.5 5",
  ],
  tag: ["M3 12V4h8l10 10-8 8L3 12z", "M7.5 8h.01"],
  settings: ["M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12", "M16 4v4M10 10v4M18 16v4"],
  logout: ["M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3", "M10 16l-4-4 4-4", "M6 12h10"],
  briefcase: ["M4 8h16v11H4z", "M9 8V5h6v3", "M4 13h16"],
  plus: ["M12 5v14M5 12h14"],
  minus: ["M5 12h14"],
  sparkle: ["M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z"],
  mail: ["M4 6h16v12H4z", "M4 7l8 6 8-6"],
} as const;

export type IconName = keyof typeof PATHS;

/* Icons that point "forward". In Arabic forward is to the left, so these are
   mirrored; a calendar or a bell must never be. */
const DIRECTIONAL: IconName[] = ["arrow"];

type IconProps = {
  name: IconName;
  className?: string;
  /* Give a label only when the icon carries meaning on its own, e.g. a close
     button with no text. Next to a word, it stays silent. */
  label?: string;
};

export function Icon({ name, className = "h-5 w-5", label }: IconProps) {
  const flip = DIRECTIONAL.includes(name) ? "rtl:-scale-x-100" : "";

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${flip} ${className}`}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
