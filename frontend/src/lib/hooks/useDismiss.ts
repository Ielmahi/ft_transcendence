import { useEffect, useRef, type RefObject } from "react";
import { useLocation } from "react-router";

type Refs = RefObject<HTMLElement | null>[];

export function useDismiss(open: boolean, onClose: () => void, inside: Refs, trigger?: RefObject<HTMLElement | null>): void {
  const { pathname, search, hash } = useLocation();
  const close = useRef(onClose);
  const insideRef = useRef(inside);
  const triggerRef = useRef(trigger);

  useEffect(() => {
    close.current = onClose;
    insideRef.current = inside;
    triggerRef.current = trigger;
  });

  useEffect(() => {
    close.current();
  }, [pathname, search, hash]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!insideRef.current.some((ref) => ref.current?.contains(target))) close.current();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      close.current();
      triggerRef.current?.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
}
