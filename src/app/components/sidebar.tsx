import React from "react";
import {
  LayoutDashboard, Package, Settings, LogOut, X,
  BarChart3, Truck, ShoppingCart, PanelLeftClose, PanelLeftOpen,
} from "./icons";
import { useAuth } from "./auth-context";
import { adminHref } from "./use-hash-route";
import { cn } from "../../lib/utils";

const logoImage = "/logo.png";
const DESKTOP_QUERY = "(min-width: 1024px)";

interface SidebarProps {
  currentPage: string;
  onNavigate: (page: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  isMinimized: boolean;
  onToggleMinimize: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
}

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = React.useState(() => window.matchMedia(DESKTOP_QUERY).matches);
  React.useEffect(() => {
    const mql = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => setIsDesktop(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  return isDesktop;
}

const roleLabel: Record<string, string> = {
  superadmin: "Superadmin", manager: "Manager", clerk: "Clerk", viewer: "Viewer",
};

export function Sidebar({ currentPage, onNavigate, isOpen, onToggle, isMinimized, onToggleMinimize }: SidebarProps) {
  const { currentUser, logout, getUserPermissions } = useAuth();
  const isSuperAdmin = currentUser?.role === "superadmin";
  const perms = currentUser ? getUserPermissions(currentUser.id) : null;
  const isDesktop = useIsDesktop();
  const firstLinkRef = React.useRef<HTMLAnchorElement>(null);
  const collapsed = isDesktop && isMinimized;
  // Off-screen drawer on mobile: keep it out of the tab order and away from screen readers.
  const hiddenOnMobile = !isDesktop && !isOpen;

  const allLinks: NavItem[] = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "inventory", label: "Inventory", icon: Package },
    { id: "customers", label: "Customers", icon: ShoppingCart },
    { id: "suppliers", label: "Suppliers", icon: Truck },
    { id: "reports", label: "Reports", icon: BarChart3 },
  ];

  const visibleLinks = allLinks.filter((link) => {
    if (isSuperAdmin) return true;
    if (link.id === "dashboard") return perms?.canAccessDashboard;
    if (link.id === "inventory") return perms?.canViewInventory;
    if (link.id === "customers") return perms?.canViewCustomers;
    if (link.id === "suppliers") return perms?.canViewSuppliers;
    if (link.id === "reports") return perms?.canViewReports;
    return false;
  });

  // Escape closes the mobile drawer; opening it moves focus inside.
  React.useEffect(() => {
    if (!isOpen || isDesktop) return;
    firstLinkRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onToggle(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, isDesktop, onToggle]);

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, page: string) => {
    // Let modified clicks open a new tab as usual.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(page);
    if (!isDesktop && isOpen) onToggle();
  };

  const navLink = (link: NavItem, index: number) => {
    const Icon = link.icon;
    const isActive = currentPage === link.id;
    return (
      <a
        key={link.id}
        ref={index === 0 ? firstLinkRef : undefined}
        href={adminHref(link.id)}
        onClick={(e) => handleNav(e, link.id)}
        title={collapsed ? link.label : undefined}
        aria-label={collapsed ? link.label : undefined}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "relative flex min-h-10 w-full items-center gap-3 text-left transition-colors duration-150",
          collapsed ? "justify-center px-0" : "pl-5 pr-3",
          isActive
            ? "bg-[var(--nav-active-bg)] font-semibold text-[var(--nav-active-fg)]"
            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
        )}
      >
        {/* Selection rail, flush with the sidebar edge */}
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 left-0 w-[3px] bg-[var(--nav-rail)] transition-opacity duration-150",
            isActive ? "opacity-100" : "opacity-0"
          )}
        />
        <Icon
          className={cn("h-[18px] w-[18px] shrink-0", isActive && "text-[var(--nav-rail)]")}
          aria-hidden="true"
        />
        {!collapsed && <span className="flex-1 text-sm">{link.label}</span>}
      </a>
    );
  };

  const initial = currentUser?.name?.charAt(0).toUpperCase();

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && !isDesktop && (
        <div className="fixed inset-0 z-40 bg-black/50" onClick={onToggle} aria-hidden="true" />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-screen w-56 flex-col bg-sidebar transition-[transform,width] duration-300 ease-out lg:sticky lg:top-0 lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full",
          isMinimized ? "lg:w-16" : "lg:w-56"
        )}
        aria-label="Main navigation"
        aria-hidden={hiddenOnMobile || undefined}
        {...(hiddenOnMobile ? { inert: "" } : {})}
      >
        {/* Logo / Branding */}
        <div className={cn("flex items-center justify-between border-b border-sidebar-border", collapsed ? "flex-col gap-2 px-2 py-3" : "py-3.5 pl-4 pr-2")}>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-sidebar-border">
              <img src={logoImage} alt="GISSMATIC" className="h-full w-full object-cover" />
            </div>
            {!collapsed && (
              <div>
                <p className="text-sm font-semibold tracking-wide text-sidebar-foreground">GISSMATIC</p>
                <p className="text-xs text-brand">Automatisierung</p>
              </div>
            )}
          </div>
          <button
            onClick={onToggle}
            aria-label="Close menu"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            onClick={onToggleMinimize}
            className="hidden h-10 w-10 items-center justify-center rounded-xl text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground lg:flex"
            title={isMinimized ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={isMinimized ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!isMinimized}
          >
            {isMinimized ? <PanelLeftOpen className="h-4 w-4" aria-hidden="true" /> : <PanelLeftClose className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>

        {/* Work areas */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto py-3" aria-label="Pages">
          {visibleLinks.map(navLink)}
        </nav>

        {/* Admin + account */}
        <div className="space-y-0.5 border-t border-sidebar-border py-2">
          {isSuperAdmin && navLink({ id: "settings", label: "Settings", icon: Settings }, visibleLinks.length)}

          {!collapsed ? (
            <div className="flex items-center gap-3 py-2 pl-5 pr-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft" aria-hidden="true">
                <span className="text-sm font-bold text-brand">{initial}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-sidebar-foreground">{currentUser?.name}</p>
                <p className="text-xs text-sidebar-foreground/70">{roleLabel[currentUser?.role || "viewer"]}</p>
              </div>
            </div>
          ) : (
            <div className="flex justify-center py-1" title={currentUser?.name}>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft" aria-hidden="true">
                <span className="text-sm font-bold text-brand">{initial}</span>
              </div>
            </div>
          )}

          <button
            onClick={logout}
            title={collapsed ? "Sign out" : undefined}
            aria-label={collapsed ? "Sign out" : undefined}
            className={cn(
              "flex min-h-10 w-full items-center gap-3 text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground",
              collapsed ? "justify-center" : "pl-5 pr-3"
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="text-sm">Sign out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
