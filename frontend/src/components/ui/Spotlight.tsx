import { useRef, type PointerEvent, type ReactNode } from "react";

/* A section with a soft green light that follows the cursor. The position is
   written straight into two CSS variables on the element, not into React
   state: the mouse moves dozens of times per second, and a re-render for each
   move would be wasted work. */

type SpotlightProps = {
  children: ReactNode;
  className?: string;
};

export function Spotlight({ children, className = "" }: SpotlightProps) {
  const ref = useRef<HTMLElement>(null);

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const element = ref.current;
    if (!element) return;
    const box = element.getBoundingClientRect();
    element.style.setProperty("--spot-x", `${event.clientX - box.left}px`);
    element.style.setProperty("--spot-y", `${event.clientY - box.top}px`);
  }

  return (
    <section ref={ref} onPointerMove={onPointerMove} className={`group ${className}`}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(500px circle at var(--spot-x, 50%) var(--spot-y, 50%), color-mix(in srgb, var(--color-brand-500) 14%, transparent), transparent 70%)",
        }}
      />
      {children}
    </section>
  );
}
