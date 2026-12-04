import React, { useEffect, useState } from "react";
import {
  LayoutDashboard, Package, ShoppingCart, Truck, BarChart3, Settings,
  ArrowDownToLine, ArrowUpFromLine, Snowflake,
} from "lucide-react";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut,
} from "./ui/command";
import { useQuickActions } from "./global-actions";
import { navigateTo } from "./use-hash-route";
import { searchProducts } from "../../lib/product-search";
import { Product } from "../../lib/types";

interface CommandMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allowedPages: string[];
}

const PAGES = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "inventory", label: "Inventory", Icon: Package },
  { id: "customers", label: "Customers", Icon: ShoppingCart },
  { id: "suppliers", label: "Suppliers", Icon: Truck },
  { id: "reports", label: "Reports", Icon: BarChart3 },
  { id: "settings", label: "Settings", Icon: Settings },
];

/** Ctrl+K / Cmd+K: jump to a page, a product, or a stock action. */
export function CommandMenu({ open, onOpenChange, allowedPages }: CommandMenuProps) {
  const actions = useQuickActions();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);

  useEffect(() => {
    if (!open) { setQuery(""); setResults([]); }
  }, [open]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      const found = await searchProducts(query, 8);
      if (active) setResults(found);
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);

  const run = (fn: () => void) => { onOpenChange(false); fn(); };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Quick search" description="Search products, pages and stock actions">
      <CommandInput placeholder="Search part number, product or page…" value={query} onValueChange={setQuery} />
      <CommandList>
        <CommandEmpty>{query.trim().length < 2 ? "Type at least 2 characters to search products." : "No matches."}</CommandEmpty>
        {results.length > 0 && (
          <CommandGroup heading="Products">
            {results.map((p) => (
              <CommandItem
                key={p.id}
                value={`${p.partNumber} ${p.name}`}
                onSelect={() => run(() => navigateTo("inventory", { q: p.partNumber }))}
              >
                <Package aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{p.partNumber}</p>
                </div>
                <span className={`tabular-nums text-xs font-semibold ${p.quantity === 0 ? "text-danger" : "text-muted-foreground"}`}>
                  {p.quantity} {p.trackingType === "SN" ? "SN" : "units"}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {actions && (actions.canAdd || actions.canOut || actions.canFreeze) && (
          <CommandGroup heading="Stock actions">
            {actions.canAdd && (
              <CommandItem value="stock in add" onSelect={() => run(() => actions.openAddStock())}>
                <ArrowDownToLine aria-hidden="true" />Stock in
              </CommandItem>
            )}
            {actions.canOut && (
              <CommandItem value="stock out remove" onSelect={() => run(() => actions.openOutStock())}>
                <ArrowUpFromLine aria-hidden="true" />Stock out
              </CommandItem>
            )}
            {actions.canFreeze && (
              <CommandItem value="freeze list frozen" onSelect={() => run(() => actions.openFreezeList())}>
                <Snowflake aria-hidden="true" />Frozen stock list
              </CommandItem>
            )}
          </CommandGroup>
        )}
        <CommandGroup heading="Go to">
          {PAGES.filter((p) => allowedPages.includes(p.id)).map(({ id, label, Icon }) => (
            <CommandItem key={id} value={`go ${label}`} onSelect={() => run(() => navigateTo(id))}>
              <Icon aria-hidden="true" />{label}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
      <div className="border-t px-3 py-2 text-xs text-muted-foreground">
        <CommandShortcut className="ml-0">Enter</CommandShortcut> to open · <CommandShortcut className="ml-0">Esc</CommandShortcut> to close
      </div>
    </CommandDialog>
  );
}
