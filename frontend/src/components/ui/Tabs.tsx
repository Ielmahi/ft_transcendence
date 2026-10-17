import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

/* Accessible tabs (the WAI-ARIA tabs pattern). Only the selected tab is in the
   Tab order; the arrow keys move between tabs, and selecting one shows its
   panel. Used for the dashboard's booking statuses. */

export type TabItem<T extends string> = {
  id: T;
  label: string;
  count?: number;
};

type TabsProps<T extends string> = {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  children: ReactNode;
};

export function Tabs<T extends string>({ items, value, onChange, children }: TabsProps<T>) {
  const { i18n } = useTranslation();
  const baseId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const tabId = (id: T) => `${baseId}-tab-${id}`;
  const panelId = `${baseId}-panel`;

  /* Wraps around: "next" on the last tab goes back to the first. */
  function select(index: number) {
    const target = (index + items.length) % items.length;
    const item = items[target];
    if (!item) return;
    onChange(item.id);
    refs.current[target]?.focus();
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    /* "Next" is to the right in French and to the left in Arabic. */
    const rtl = i18n.dir() === "rtl";
    const next = rtl ? "ArrowLeft" : "ArrowRight";
    const previous = rtl ? "ArrowRight" : "ArrowLeft";

    if (event.key === next) select(index + 1);
    else if (event.key === previous) select(index - 1);
    else if (event.key === "Home") select(0);
    else if (event.key === "End") select(items.length - 1);
    else return;

    event.preventDefault();
  }

  return (
    <div>
      <div role="tablist" className="flex gap-6 overflow-x-auto border-b border-line">
        {items.map((item, index) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              ref={(node) => {
                refs.current[index] = node;
              }}
              id={tabId(item.id)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={[
                "relative -mb-px flex shrink-0 items-center gap-2 rounded-t-field border-b-2 px-1 py-3 text-sm",
                /* ring-inset: the bar scrolls sideways (overflow-x-auto), which
                   would cut a ring drawn outside the button. */
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500",
                selected
                  ? "border-brand-600 font-medium text-ink"
                  : "border-transparent text-muted hover:text-ink",
              ].join(" ")}
            >
              {item.label}
              {item.count !== undefined && (
                <span className="rounded-full bg-sand px-2 py-0.5 text-xs text-muted">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div id={panelId} role="tabpanel" aria-labelledby={tabId(value)} className="pt-6">
        {children}
      </div>
    </div>
  );
}
