import React from "react";
import { Search, X, AlertTriangle } from "./icons";
import { LOW_STOCK_LIMIT } from "../../lib/hooks/useProducts";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { cn } from "../../lib/utils";

export interface InventoryFilterValues {
  q: string;
  status: string;
  category: string;
  type: string;
}

interface InventoryFiltersProps {
  searchInput: string;
  onSearchInput: (v: string) => void;
  values: InventoryFilterValues;
  categories: string[];
  onChange: (patch: Partial<InventoryFilterValues>) => void;
}

const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "in", label: "In stock" },
  { value: "low", label: "Low" },
  { value: "out", label: "Out of stock" },
];

/** Search plus status, category and tracking filters. Values live in the URL. */
export function InventoryFilters({ searchInput, onSearchInput, values, categories, onChange }: InventoryFiltersProps) {
  const hasFilters = !!(values.q || values.status || values.category || values.type);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1 md:max-w-md">
          <label htmlFor="inventory-search" className="sr-only">Search inventory</label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            id="inventory-search"
            type="search"
            placeholder="Search by name or part number…"
            value={searchInput}
            onChange={(e) => onSearchInput(e.target.value)}
            className="h-11 rounded-xl border-border bg-card pl-10"
          />
        </div>
        <div className="flex gap-2">
          <Select value={values.category || "all"} onValueChange={(v) => onChange({ category: v === "all" ? "" : v })}>
            <SelectTrigger className="h-11 w-full rounded-xl bg-card md:w-44" aria-label="Category">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={values.type || "all"} onValueChange={(v) => onChange({ type: v === "all" ? "" : v })}>
            <SelectTrigger className="h-11 w-full rounded-xl bg-card md:w-40" aria-label="Tracking type">
              <SelectValue placeholder="Tracking" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tracking</SelectItem>
              <SelectItem value="SN">Serial number</SelectItem>
              <SelectItem value="QTY">Quantity</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Stock status">
        {STATUS_OPTIONS.map((o) => {
          const active = values.status === o.value;
          return (
            <button
              key={o.value || "all"}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ status: o.value })}
              className={cn(
                "min-h-9 rounded-full border px-3.5 text-sm font-medium transition-colors sap:rounded-lg sap:font-semibold",
                active
                  ? "border-primary bg-primary text-primary-foreground sap:bg-primary-soft sap:text-primary"
                  : "border-border bg-card text-foreground hover:border-primary-border hover:bg-primary-soft sap:border-[var(--sap-button-border)] sap:text-primary sap:hover:border-[var(--sap-button-border)] sap:hover:bg-[#eaecee]"
              )}
            >
              {o.label}
            </button>
          );
        })}
        {hasFilters && (
          <button
            type="button"
            onClick={() => { onSearchInput(""); onChange({ q: "", status: "", category: "", type: "" }); }}
            className="ml-1 inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-sm font-medium text-primary hover:underline"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

/** Stock level as words plus color, so status never depends on color alone. */
export function StockStatusBadge({ quantity, className }: { quantity: number; className?: string }) {
  if (quantity === 0) {
    return (
      <span data-slot="status-tag" className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger-strong", className)}>
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />Out of stock
      </span>
    );
  }
  if (quantity < LOW_STOCK_LIMIT) {
    return <span data-slot="status-tag" className={cn("inline-flex whitespace-nowrap rounded-full bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning", className)}>Low stock</span>;
  }
  return <span data-slot="status-tag" className={cn("inline-flex whitespace-nowrap rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success", className)}>In stock</span>;
}
