import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./ErrorBoundary";
import { ThemeToggle } from "./ThemeToggle";
import { CurrencySelect } from "./ui/CurrencySelect";
import { CurrencyProvider } from "../state/currency";
import { useAuth } from "../state/auth";
import {
  maxTableMinWidthIn,
  readSidebarWidthPx,
  shouldUseShellDrawerMode,
} from "./shellDrawerMode";

type NavItem = {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
};

function Icon(props: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {props.children}
    </svg>
  );
}

const NAV_ITEMS: NavItem[] = [
  {
    to: "/dashboard",
    label: "Dashboard",
    end: true,
    icon: (
      <Icon>
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </Icon>
    ),
  },
  {
    to: "/cashflow",
    label: "Cashflow",
    icon: (
      <Icon>
        <path d="M4 20V10" />
        <path d="M10 20V4" />
        <path d="M16 20v-7" />
        <path d="M22 20H2" />
      </Icon>
    ),
  },
  {
    to: "/accounts",
    label: "Wealth",
    icon: (
      <Icon>
        <rect x="2.5" y="6" width="19" height="13" rx="2" />
        <path d="M2.5 10.5h19" />
        <path d="M6.5 15h4" />
      </Icon>
    ),
  },
  {
    to: "/organize",
    label: "Organize",
    icon: (
      <Icon>
        <path d="M3.5 6.5 10 3l6.5 3.5v6L10 16l-6.5-3.5v-6Z" transform="translate(2 3)" />
        <path d="M12 9.5v10" />
        <path d="M5.5 6.5 12 9.5l6.5-3" />
      </Icon>
    ),
  },
  {
    to: "/settings",
    label: "Settings",
    icon: (
      <Icon>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.56-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.08a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.08a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1.03Z" />
      </Icon>
    ),
  },
];

function pageTitle(pathname: string): string {
  if (pathname.startsWith("/cashflow") || pathname.startsWith("/statistics")) {
    return "Cashflow";
  }
  if (
    pathname.startsWith("/accounts") ||
    pathname.startsWith("/markets") ||
    pathname.startsWith("/tax") ||
    pathname.startsWith("/wealth")
  ) {
    return "Wealth";
  }
  if (pathname.startsWith("/organize") || pathname.startsWith("/categories") || pathname.startsWith("/tags")) {
    return "Organize";
  }
  if (pathname.startsWith("/transfers")) {
    return "Transfers";
  }
  const item = NAV_ITEMS.find((nav) =>
    nav.end ? pathname === nav.to : pathname.startsWith(nav.to),
  );
  return item?.label ?? "Dashboard";
}

function navIsActive(to: string, pathname: string, end?: boolean): boolean {
  if (to === "/accounts") {
    return (
      pathname.startsWith("/accounts") ||
      pathname.startsWith("/markets") ||
      pathname.startsWith("/wealth")
    );
  }
  if (to === "/organize") {
    return (
      pathname.startsWith("/organize") ||
      pathname.startsWith("/categories") ||
      pathname.startsWith("/tags")
    );
  }
  if (to === "/cashflow") {
    return pathname.startsWith("/cashflow") || pathname.startsWith("/statistics");
  }
  if (end) return pathname === to;
  return pathname.startsWith(to);
}


export function AppShell() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState(false);
  const contentRef = useRef<HTMLElement>(null);
  const initial = (user?.username ?? user?.email ?? "?").slice(0, 1);

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerMode) setNavOpen(false);
  }, [drawerMode]);

  useEffect(() => {
    const root = contentRef.current;
    if (!root) return;

    let frame = 0;
    let measuring = false;
    const update = () => {
      if (measuring) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        measuring = true;
        try {
          // Prefer layout viewport (clientWidth) over window.innerWidth —
          // device emulation and scrollbars can diverge and leave sticky
          // sidebar crushing the content at phone widths.
          const viewportWidth = document.documentElement.clientWidth;
          setDrawerMode(
            shouldUseShellDrawerMode(
              viewportWidth,
              maxTableMinWidthIn(root),
              readSidebarWidthPx(),
            ),
          );
        } finally {
          // Defer clear so ResizeObserver from width:0 measure is ignored.
          requestAnimationFrame(() => {
            measuring = false;
          });
        }
      });
    };

    update();
    const resizeObserver = new ResizeObserver(update);
    resizeObserver.observe(root);
    resizeObserver.observe(document.documentElement);
    const mutationObserver = new MutationObserver(update);
    mutationObserver.observe(root, { childList: true, subtree: true });
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [pathname]);

  useEffect(() => {
    if (!navOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setNavOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navOpen]);

  useEffect(() => {
    if (!navOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [navOpen]);

  const sidebarClass = navOpen
    ? "shell-sidebar shell-sidebar--open"
    : "shell-sidebar";

  const shellClass = [
    "shell",
    drawerMode ? "shell--drawer-mode" : "",
    navOpen ? "shell--nav-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <CurrencyProvider>
      <div className={shellClass}>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <button
          type="button"
          className="shell-backdrop"
          aria-label="Close navigation"
          aria-hidden={!navOpen}
          tabIndex={navOpen ? 0 : -1}
          onClick={() => setNavOpen(false)}
        />
        <aside id="shell-sidebar" className={sidebarClass}>
          <p className="shell-brand">
            <span className="shell-brand-mark" aria-hidden>
              <Icon>
                <path d="M4 17 9.5 11l4 4L20 8" />
                <path d="M20 13V8h-5" />
              </Icon>
            </span>
            Finance Dashboard
          </p>
          <nav className="shell-nav" aria-label="Main">
            {NAV_ITEMS.map((item) => {
              const active = navIsActive(item.to, pathname, item.end);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={active ? "active" : undefined}
                  end={item.end}
                  aria-current={active ? "page" : undefined}
                >
                  {item.icon}
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
          <div className="shell-sidebar-footer">
            <div className="shell-user">
              <span className="shell-user-avatar" aria-hidden>
                {initial}
              </span>
              <span className="shell-user-meta">
                <span className="shell-user-name">
                  {user?.username ?? user?.email}
                </span>
                <span className="shell-user-email" title={user?.email ?? ""}>
                  {user?.email}
                </span>
              </span>
            </div>
            <div className="shell-sidebar-actions">
              <ThemeToggle />
              <button type="button" className="shell-logout" onClick={logout}>
                Log out
              </button>
            </div>
          </div>
        </aside>
        <div className="shell-main">
          <header className="shell-topbar">
            <div className="shell-topbar-start">
              <button
                type="button"
                className="shell-menu-btn"
                aria-expanded={navOpen}
                aria-controls="shell-sidebar"
                aria-label={navOpen ? "Close menu" : "Open menu"}
                onClick={() => setNavOpen((open) => !open)}
              >
                {navOpen ? (
                  <Icon>
                    <path d="M6 6l12 12" />
                    <path d="M18 6 6 18" />
                  </Icon>
                ) : (
                  <Icon>
                    <path d="M4 7h16" />
                    <path d="M4 12h16" />
                    <path d="M4 17h16" />
                  </Icon>
                )}
              </button>
              <h1 className="shell-page-title">{pageTitle(pathname)}</h1>
            </div>
            <div className="shell-topbar-actions">
              <CurrencySelect />
            </div>
          </header>
          <main className="shell-content" id="main-content" ref={contentRef}>
            <ErrorBoundary key={pathname}>
              <Outlet />
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </CurrencyProvider>
  );
}
