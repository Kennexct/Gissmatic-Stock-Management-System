import { cn } from "../../lib/utils";

interface SerialListProps {
  serials: string[];
  /** Grid column classes, e.g. "grid-cols-2 lg:grid-cols-4" */
  columns?: string;
  className?: string;
}

/** Numbered ledger of serial numbers: one per line with a hairline under it, flowing across columns. */
export function SerialList({ serials, columns = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4", className }: SerialListProps) {
  if (serials.length === 0) {
    return <p className="text-sm text-muted-foreground">No serial numbers in stock.</p>;
  }
  const width = String(serials.length).length;
  return (
    <ol className={cn("grid gap-x-8", columns, className)}>
      {serials.map((sn, idx) => (
        <li key={`${sn}-${idx}`} className="flex items-baseline gap-2.5 border-b border-border-subtle py-1.5 text-[13px]">
          <span
            className="shrink-0 text-right tabular-nums text-muted-foreground"
            style={{ width: `${width}ch` }}
            aria-hidden="true"
          >
            {idx + 1}
          </span>
          <span className="min-w-0 truncate font-mono text-foreground" title={sn}>{sn}</span>
        </li>
      ))}
    </ol>
  );
}
