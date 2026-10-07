import type { ReactNode } from "react";

/* The page width. Sections that must reach the screen edges (hero, bands)
   stay outside it and put a Container around their own text instead. */

type ContainerProps = {
  children: ReactNode;
  className?: string;
};

export function Container({ children, className = "" }: ContainerProps) {
  return <div className={`mx-auto w-full max-w-6xl px-4 ${className}`}>{children}</div>;
}
