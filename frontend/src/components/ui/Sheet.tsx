import { useEffect, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

type SheetProps = {
  open: boolean;
  label: string;
  panelRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
};

export function Sheet({ open, label, panelRef, children }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      root.style.overflow = previous;
    };
  }, [open, panelRef]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div aria-hidden="true" className="absolute inset-0 bg-black/40" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col overflow-hidden rounded-t-[1.5rem] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-lift focus:outline-none"
      >
        <div aria-hidden="true" className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line" />
        {children}
      </div>
    </div>,
    document.body,
  );
}
