import React, { useEffect, useId, useRef, useState } from "react";
import { Search, ScanBarcode } from "./icons";
import { searchProducts } from "../../lib/product-search";
import { Product } from "../../lib/types";
import { cn } from "../../lib/utils";
import { isCoarsePointer } from "../../lib/hooks/useTouchKeyboard";

interface ProductPickerProps {
  id: string;
  value: string;
  /** Called on every keystroke or scan. */
  onValueChange: (text: string) => void;
  /** Called when a product is picked from the list. */
  onSelect: (product: Product) => void;
  /** The product currently chosen, if any: hides the list once picked. */
  selected?: Product | null;
  onResultsChange?: (count: number) => void;
  placeholder?: string;
  autoFocus?: boolean;
  describedBy?: string;
}

/**
 * Search-as-you-type product field (name or part number) that also accepts a barcode scan.
 * Shows stock per result so the user can pick the right part. ARIA combobox pattern.
 */
export function ProductPicker({
  id, value, onValueChange, onSelect, selected, onResultsChange, placeholder, autoFocus, describedBy,
}: ProductPickerProps) {
  const listId = useId();
  const [results, setResults] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isPicked = !!selected && selected.partNumber.toLowerCase() === value.trim().toLowerCase();

  useEffect(() => {
    if (isPicked || value.trim().length < 2) {
      setResults([]);
      if (value.trim().length < 2) onResultsChange?.(-1);
      return;
    }
    let live = true;
    setLoading(true);
    const t = setTimeout(async () => {
      const found = await searchProducts(value, 8);
      if (!live) return;
      setResults(found);
      setActive(found.length ? 0 : -1);
      setLoading(false);
      onResultsChange?.(found.length);
    }, 200);
    return () => { live = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, isPicked]);

  const pick = (p: Product) => {
    onSelect(p);
    setOpen(false);
    setResults([]);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      // Scanners send the code followed by Enter: prefer an exact part number match.
      const exact = results.find((p) => p.partNumber.toLowerCase() === value.trim().toLowerCase());
      const choice = exact || (open && active >= 0 ? results[active] : undefined);
      if (choice) { e.preventDefault(); pick(choice); }
    } else if (e.key === "Escape" && open && results.length > 0) {
      e.stopPropagation();
      setOpen(false);
    }
  };

  const showList = open && !isPicked && value.trim().length >= 2;

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          aria-describedby={describedBy}
          autoComplete="off"
          autoFocus={autoFocus && !isCoarsePointer()}
          placeholder={placeholder || "Type a name or part number, or scan"}
          value={value}
          onChange={(e) => { onValueChange(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
          className="h-12 w-full rounded-xl border border-border bg-card pl-10 pr-10 font-mono text-base text-foreground outline-none transition-colors placeholder:font-sans placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        <ScanBarcode className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      </div>
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Matching products"
          className="mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-sm"
        >
          {loading && results.length === 0 && <li className="px-3 py-2.5 text-sm text-muted-foreground">Searching…</li>}
          {!loading && results.length === 0 && <li className="px-3 py-2.5 text-sm text-muted-foreground">No matching products.</li>}
          {results.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(p); }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2",
                i === active ? "bg-primary-soft" : "hover:bg-surface-subtle"
              )}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{p.name}</p>
                <p className="font-mono text-xs text-muted-foreground">{p.partNumber}</p>
              </div>
              <span className={cn("shrink-0 text-xs font-semibold tabular-nums", p.quantity === 0 ? "text-danger" : "text-muted-foreground")}>
                {p.quantity === 0 ? "Out of stock" : `${p.quantity} ${p.trackingType === "SN" ? "SN" : "units"}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
