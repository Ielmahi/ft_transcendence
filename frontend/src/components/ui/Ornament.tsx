/* Small zellige-inspired motif. Drawn in code rather than shipped as an image
   so it stays sharp at any size and takes its colour from the text colour. */

type OrnamentProps = {
  className?: string;
};

export function Ornament({ className = "h-5 w-5" }: OrnamentProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      {/* Four petals around a centre: the simplest zellige rosette. */}
      <path d="M12 2c1.6 3.2 2.8 4.4 6 6-3.2 1.6-4.4 2.8-6 6-1.6-3.2-2.8-4.4-6-6 3.2-1.6 4.4-2.8 6-6z" />
      <path d="M12 10c1.6 3.2 2.8 4.4 6 6-3.2 1.6-4.4 2.8-6 6-1.6-3.2-2.8-4.4-6-6 3.2-1.6 4.4-2.8 6-6z" />
    </svg>
  );
}

/* The vertical border strip that runs down the left edge of the hero, echoing
   a carved plaster panel. It repeats the same diamond shape. */
export function OrnamentStrip({ className = "" }: OrnamentProps) {
  return (
    <svg
      viewBox="0 0 24 240"
      aria-hidden="true"
      preserveAspectRatio="none"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
    >
      {[20, 80, 140, 200].map((y) => (
        <g key={y}>
          <path d={`M12 ${y - 14} L22 ${y} L12 ${y + 14} L2 ${y} Z`} />
          <path d={`M12 ${y - 7} L17 ${y} L12 ${y + 7} L7 ${y} Z`} />
        </g>
      ))}
    </svg>
  );
}
