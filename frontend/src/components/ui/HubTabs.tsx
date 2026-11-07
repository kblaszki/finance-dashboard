import { NavLink, useLocation } from "react-router-dom";

export type HubTabItem = {
  to: string;
  label: string;
  /** Path prefix that keeps this tab selected (defaults to `to`). */
  match?: string;
  /** When true, only exact `match` selects the tab (no child path prefix). */
  end?: boolean;
};

function pathMatches(
  pathname: string,
  match: string,
  end?: boolean,
): boolean {
  if (pathname === match) return true;
  if (end) return false;
  return pathname.startsWith(`${match}/`);
}

export function HubTabs(props: {
  ariaLabel: string;
  items: HubTabItem[];
}) {
  const { ariaLabel, items } = props;
  const { pathname } = useLocation();

  return (
    <nav className="hub-tabs" aria-label={ariaLabel}>
      {items.map((item) => {
        const match = item.match ?? item.to;
        const selected = pathMatches(pathname, match, item.end);
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={
              selected
                ? "hub-tabs__btn hub-tabs__btn--active"
                : "hub-tabs__btn"
            }
            aria-current={selected ? "page" : undefined}
          >
            {item.label}
          </NavLink>
        );
      })}
    </nav>
  );
}
