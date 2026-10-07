import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/* Shown when a list comes back empty. It says what happened and what to do
   next, so an empty result never looks like a broken page. */

type EmptyStateProps = {
  icon?: IconName;
  title: string;
  message?: string;
  action?: ReactNode;
};

export function EmptyState({ icon = "search", title, message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <h3 className="font-semibold">{title}</h3>
      {message && <p className="max-w-sm text-sm text-muted">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
