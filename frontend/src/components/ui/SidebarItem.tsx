import type { ReactNode, Ref } from "react";
import { Link } from "react-router";
import { CountBadge } from "./CountBadge";
import { Icon, type IconName } from "./Icon";

type Common = {
  icon: IconName;
  label: string;
  badge?: number;
  badgeLabel?: string;
  collapsed?: boolean;
  active?: boolean;
};

type SidebarItemProps = Common &
  (
    | { to: string; onClick?: never; expanded?: never; controls?: never; buttonRef?: never }
    | { to?: never; onClick: () => void; expanded?: boolean; controls?: string; buttonRef?: Ref<HTMLButtonElement> }
  );

export function SidebarItem(props: SidebarItemProps) {
  const { icon, label, badge = 0, badgeLabel, collapsed = false, active = false } = props;

  const className = [
    "group relative flex h-10 w-full items-center rounded-field text-sm font-medium transition-colors",
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
    collapsed ? "justify-center" : "gap-3 px-3",
    active ? "bg-sand text-ink" : "text-muted hover:bg-sand/70 hover:text-ink",
  ].join(" ");

  const face: ReactNode = (
    <>
      {active && (
        <span aria-hidden="true" className="absolute inset-y-2 start-0 w-1 rounded-full bg-highlight" />
      )}
      <span className="relative flex shrink-0">
        <Icon name={icon} className="h-5 w-5" />
        {collapsed && <CountBadge count={badge} max={9} className="absolute -end-2 -top-2" />}
      </span>
      <span className={collapsed ? "sr-only" : "min-w-0 flex-1 truncate text-start"}>{label}</span>
      {!collapsed && <CountBadge count={badge} />}
      {badge > 0 && badgeLabel && <span className="sr-only">, {badgeLabel}</span>}
      {collapsed && (
        <span
          aria-hidden="true"
          className="pointer-events-none invisible absolute start-full z-50 ms-3 whitespace-nowrap rounded-field bg-ink px-2.5 py-1.5 text-xs font-medium text-surface opacity-0 shadow-lift transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
        >
          {label}
        </span>
      )}
    </>
  );

  if (props.to !== undefined) {
    return (
      <Link to={props.to} aria-current={active ? "page" : undefined} className={className}>
        {face}
      </Link>
    );
  }

  return (
    <button
      ref={props.buttonRef}
      type="button"
      onClick={props.onClick}
      aria-expanded={props.expanded}
      aria-controls={props.controls}
      className={className}
    >
      {face}
    </button>
  );
}
