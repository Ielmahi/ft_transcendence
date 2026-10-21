import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Icon, type IconName } from "../components/ui/Icon";

/* "Services ▾" in the header: the two kinds of cleaning the site offers,
   each with one line saying what it is, and a link to all the cleaners.
   A disclosure (button + panel) like the user menu: closes on a click
   outside, on Escape, or when a link is followed. */

const SERVICES: { key: "regular" | "deep"; icon: IconName }[] = [
  { key: "regular", icon: "home" },
  { key: "deep", icon: "sparkle" },
];

export function ServicesMenu({ className }: { className: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-1 ${className}`}
      >
        {t("nav.services")}
        <Icon name="chevronDown" className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute start-0 top-full z-50 mt-2 w-80 rounded-card border border-line bg-surface p-2 text-ink shadow-lg"
        >
          {SERVICES.map(({ key, icon }) => (
            <Link
              key={key}
              to="/cleaners"
              onClick={() => setOpen(false)}
              className="flex gap-3 rounded-field p-3 hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <Icon name={icon} className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{t(`nav.servicesMenu.${key}.title`)}</span>
                <span className="mt-0.5 block text-sm text-muted">{t(`nav.servicesMenu.${key}.text`)}</span>
              </span>
            </Link>
          ))}
          <Link
            to="/cleaners"
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center justify-between rounded-field border-t border-line px-3 pb-2 pt-3 text-sm font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            {t("nav.servicesMenu.all")}
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
