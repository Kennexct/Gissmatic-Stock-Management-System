import React, { useEffect, useState } from "react";
import { Menu, Search, ArrowDownToLine, ArrowUpFromLine, Snowflake } from "./icons";
import { useQuickActions } from "./global-actions";
import { CommandMenu } from "./command-menu";
import { ThemeSwitcher } from "./theme-switcher";

interface TopBarProps {
  pageTitle: string;
  onOpenMenu: () => void;
  isMenuOpen: boolean;
  allowedPages: string[];
}

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Sticky bar on every admin page: menu (mobile), quick search, and the stock actions,
 * so stock-in / stock-out are one click away wherever you are.
 */
export function TopBar({ pageTitle, onOpenMenu, isMenuOpen, allowedPages }: TopBarProps) {
  const actions = useQuickActions();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "/" && !typing && !document.querySelector("[role=dialog]")) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-30 h-14 shrink-0 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 sap:border-transparent sap:bg-card sap:shadow-[0_0_0.125rem_0_rgb(34_53_72/0.15),0_0.125rem_0.25rem_0_rgb(34_53_72/0.12)] sap:backdrop-blur-none">
      <div className="mx-auto flex h-full w-full max-w-7xl items-center gap-2 px-3 sm:px-5 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open menu"
          aria-expanded={isMenuOpen}
          className="lg:hidden -ml-1 flex h-11 w-11 items-center justify-center rounded-xl text-primary hover:bg-primary-soft"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <img src="/logo.png" alt="" className="h-8 w-8 rounded-lg lg:hidden" />
        <span className="sr-only">{pageTitle}</span>
        {/* Enterprise theme: product title in the shell bar, as in SAP Fiori */}
        <span className="hidden whitespace-nowrap text-base font-bold text-foreground sap:lg:mr-4 sap:lg:inline" aria-hidden="true">Stock Management</span>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Search products and pages"
          className="ml-auto lg:ml-0 flex h-11 w-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-card text-left text-sm font-normal text-muted-foreground transition-colors hover:border-primary-border lg:h-10 lg:w-80 lg:justify-start lg:px-3"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden truncate lg:inline">Search parts and pages…</span>
          <kbd className="ml-auto hidden whitespace-nowrap rounded border border-border bg-muted px-1.5 font-mono text-xs lg:inline">{isMac ? "⌘K" : "Ctrl K"}</kbd>
        </button>

        {actions && (
          <div className="flex items-center gap-2 lg:ml-auto">
            {actions.canFreeze && actions.frozenCount > 0 && (
              <button
                type="button"
                onClick={() => actions.openFreezeList()}
                aria-label={`Frozen stock, ${actions.frozenCount} item${actions.frozenCount === 1 ? "" : "s"}`}
                className="flex h-11 items-center gap-1.5 rounded-xl border border-info-border bg-info-soft px-3 text-sm font-semibold text-info hover:bg-info-border/60 lg:h-10"
              >
                <Snowflake className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">{actions.frozenCount}</span>
                <span className="hidden sm:inline">frozen</span>
              </button>
            )}
            {actions.canAdd && (
              <button
                type="button"
                onClick={() => actions.openAddStock()}
                aria-label="Stock in"
                className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-primary-border bg-card px-3 text-sm font-semibold text-primary hover:bg-primary-soft lg:h-10 sap:border-[var(--sap-button-border)] sap:hover:bg-[#eaecee]"
              >
                <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Stock in</span>
              </button>
            )}
            {actions.canOut && (
              <button
                type="button"
                onClick={() => actions.openOutStock()}
                aria-label="Stock out"
                className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover lg:h-10 sap:font-bold"
              >
                <ArrowUpFromLine className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Stock out</span>
              </button>
            )}
          </div>
        )}
        <ThemeSwitcher />
      </div>
      <CommandMenu open={searchOpen} onOpenChange={setSearchOpen} allowedPages={allowedPages} />
    </header>
  );
}
