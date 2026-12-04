import React from "react";
import {
  Package, AlertTriangle, PackageX, Snowflake, ArrowDownToLine, ArrowUpFromLine,
  ChevronRight, CheckCircle, Package2,
} from "./icons";
import {
  ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Skeleton } from "./ui/skeleton";
import { useAuth } from "./auth-context";
import { useQuickActions } from "./global-actions";
import { adminHref } from "./use-hash-route";
import { useDashboardStats } from "../../lib/hooks/useDashboardStats";
import { Product } from "../../lib/types";
import { cn } from "../../lib/utils";

interface DashboardProps {
  onNavigate?: (page: string, params?: Record<string, string | undefined>) => void;
}

interface Movement {
  id: string;
  direction: "in" | "out";
  name: string;
  detail: string;
  sub?: string;
  timestamp: string;
}

const dayKey = (d: Date) => d.toISOString().split("T")[0];

function formatWhen(ts: string) {
  const d = new Date(ts);
  const today = dayKey(new Date());
  if (dayKey(d) === today) return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** A stat tile. Renders as a link when it leads somewhere, so it works with keyboard, middle-click and Back. */
function StatTile({
  title, value, sub, Icon, tone, href, onClick, cta,
}: {
  title: string; value: React.ReactNode; sub: string; Icon: React.ElementType;
  tone: "primary" | "warning" | "danger" | "info"; href?: string; onClick?: () => void; cta: string;
}) {
  const toneClasses = {
    primary: "bg-primary-soft text-primary",
    warning: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-danger",
    info: "bg-info-soft text-info",
  }[tone];
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className={cn("mt-1 text-2xl font-semibold tabular-nums sap:text-3xl sap:font-normal", tone === "primary" ? "text-primary sap:text-foreground" : toneClasses.split(" ")[1])}>{value}</p>
        </div>
        <span className={cn("hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:flex sap:hidden!", toneClasses)} aria-hidden="true">
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
        <span className="hidden text-muted-foreground sm:inline">{sub}</span>
        <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-medium text-primary">
          {cta}<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </>
  );
  const cls = "block rounded-2xl border border-border bg-card p-4 sm:p-5 text-left transition-colors hover:border-primary-border hover:bg-surface-subtle";
  if (href) {
    return (
      <a href={href} className={cls} onClick={onClick ? (e) => { e.preventDefault(); onClick(); } : undefined}>
        {body}
      </a>
    );
  }
  return <button type="button" onClick={onClick} className={cn(cls, "w-full")}>{body}</button>;
}

export function Dashboard({ onNavigate }: DashboardProps) {
  const { auditLogs, outgoingSales, frozenStocks, customers, suppliers, categories } = useAuth();
  const quickActions = useQuickActions();
  const { totalParts, outOfStock, lowStock, totalUnits, categoryData, lowStockProducts, isLoading } = useDashboardStats();

  const go = (page: string, params?: Record<string, string | undefined>) => (e?: React.MouseEvent) => {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey)) return;
    e?.preventDefault();
    onNavigate?.(page, params);
  };

  // ── Movements per day, last 7 days (counts transactions, not units) ──
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const trendData = last7Days.map((d) => {
    const key = dayKey(d);
    const stockIn = (auditLogs || []).filter((l) => l.timestamp.startsWith(key) && l.action === "Stock-In").length;
    const stockOut = (outgoingSales || []).filter((s) => s.timestamp.startsWith(key)).length;
    return { date: d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" }), "Stock in": stockIn, "Stock out": stockOut };
  });
  const hasTrend = trendData.some((d) => d["Stock in"] + d["Stock out"] > 0);

  // ── Recent movements in both directions ──
  const movements: Movement[] = [
    ...(auditLogs || []).filter((l) => l.action === "Stock-In").map((l) => ({
      id: `in-${l.id}`, direction: "in" as const, name: l.itemName, detail: l.changeDetail.split(":")[0].replace(/\bQTY\b/, "units"),
      sub: l.userName, timestamp: l.timestamp,
    })),
    ...(outgoingSales || []).map((s) => ({
      id: `out-${s.id}`, direction: "out" as const, name: s.productName,
      detail: `−${s.quantity} ${s.trackingType === "SN" ? (s.quantity === 1 ? "SN" : "SNs") : (s.quantity === 1 ? "unit" : "units")}`,
      sub: s.customerName && s.customerName !== "—" ? s.customerName : s.partNumber, timestamp: s.timestamp,
    })),
  ].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 6);

  const restock = (p: any) => {
    quickActions?.openAddStock({
      id: p.id, partNumber: p.part_number, name: p.name, trackingType: p.tracking_type,
      quantity: p.quantity, serialNumbers: [], category: "", supplierName: "", lastUpdated: "",
    } as Product);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="lg:sticky lg:top-14 z-20 bg-background -mx-4 px-4 sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8 pt-1 lg:pt-6 pb-4 -mt-4 sm:-mt-5 lg:-mt-8 mb-2 border-b border-border">
        <h1 className="text-primary">Dashboard</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </p>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-3 rounded-2xl border border-border bg-card p-5">
              <Skeleton className="h-4 w-20" /><Skeleton className="h-7 w-14" /><Skeleton className="h-3 w-28" />
            </div>
          ))
        ) : (
          <>
            <StatTile title="Total parts" value={totalParts.toLocaleString()} sub={`${totalUnits.toLocaleString()} units on hand`}
              Icon={Package} tone="primary" cta="Inventory" href={adminHref("inventory")} onClick={() => go("inventory")()} />
            <StatTile title="Low stock" value={lowStock} sub="1 to 4 left" Icon={AlertTriangle} tone="warning"
              cta="Review" href={adminHref("inventory", { status: "low" })} onClick={() => go("inventory", { status: "low" })()} />
            <StatTile title="Out of stock" value={outOfStock} sub="Zero on hand" Icon={PackageX} tone="danger"
              cta="Review" href={adminHref("inventory", { status: "out" })} onClick={() => go("inventory", { status: "out" })()} />
            <StatTile title="Frozen stock" value={frozenStocks.length} sub="Reserved, awaiting release" Icon={Snowflake} tone="info"
              cta="Open list" onClick={() => quickActions?.openFreezeList()} />
          </>
        )}
      </div>

      {/* Needs attention */}
      <Card className="rounded-2xl border-border shadow-none">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base text-primary">
              <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
              Needs attention
            </CardTitle>
            <a href={adminHref("inventory", { status: "low" })} onClick={go("inventory", { status: "low" })} className="text-sm font-medium text-primary hover:underline">
              View all low stock
            </a>
          </div>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          {isLoading ? (
            <div className="space-y-3 px-6 py-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : lowStockProducts.length === 0 ? (
            <div className="flex items-center gap-3 px-6 py-6 text-sm text-muted-foreground">
              <CheckCircle className="h-5 w-5 text-success" aria-hidden="true" />Every product has 5 or more units in stock.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {lowStockProducts.map((p) => {
                const out = p.quantity === 0;
                return (
                  <li key={p.id} className="flex items-center gap-3 px-4 py-3 sm:px-6">
                    <span data-slot="status-tag" className={cn("inline-flex shrink-0 justify-center rounded-lg px-2 py-1 text-xs font-semibold sm:w-14", out ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning")}>
                      {out ? "Out" : "Low"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-medium text-foreground sm:truncate">{p.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{p.part_number}</p>
                    </div>
                    <span className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums text-foreground">
                      {p.quantity} <span className="text-xs font-normal text-muted-foreground">{p.tracking_type === "SN" ? "SN" : "units"}</span>
                    </span>
                    {quickActions?.canAdd && (
                      <button
                        type="button"
                        onClick={() => restock(p)}
                        aria-label={`Restock ${p.name}`}
                        className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-primary-border px-3 text-sm font-medium text-primary hover:bg-primary-soft sap:border-transparent sap:font-semibold sap:hover:bg-[#eaecee]"
                      >
                        <ArrowDownToLine className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Restock</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Movement chart */}
        <Card className="rounded-2xl border-border shadow-none lg:col-span-3">
          <CardHeader className="pb-0">
            <CardTitle className="text-base text-primary">Stock movements, last 7 days</CardTitle>
            <p className="text-xs text-muted-foreground">Number of transactions per day</p>
          </CardHeader>
          <CardContent className="h-64 pt-4">
            {hasTrend ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData} barGap={2}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} allowDecimals={false} width={28} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                  <Tooltip cursor={{ fill: "var(--surface-subtle)" }} contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", fontSize: 12 }} />
                  <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Stock in" fill="var(--success)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                  <Bar dataKey="Stock out" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
                <Package2 className="mb-2 h-8 w-8 opacity-40" aria-hidden="true" />No stock movements in the last 7 days.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent movements */}
        <Card className="rounded-2xl border-border shadow-none lg:col-span-2">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base text-primary">Recent movements</CardTitle>
              <a href={adminHref("reports")} onClick={go("reports")} className="text-sm font-medium text-primary hover:underline">View all</a>
            </div>
          </CardHeader>
          <CardContent className="px-0 pb-2">
            {movements.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-muted-foreground">No movements yet. Use Stock in or Stock out at the top of the page.</p>
            ) : (
              <ul className="divide-y divide-border">
                {movements.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 px-6 py-3">
                    <span
                      className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", m.direction === "in" ? "bg-success-soft text-success" : "bg-primary-soft text-primary")}
                      aria-label={m.direction === "in" ? "Stock in" : "Stock out"}
                      role="img"
                    >
                      {m.direction === "in" ? <ArrowDownToLine className="h-4 w-4" /> : <ArrowUpFromLine className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{m.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{m.sub}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={cn("text-sm font-semibold tabular-nums", m.direction === "in" ? "text-success" : "text-foreground")}>{m.detail}</p>
                      <p className="text-xs text-muted-foreground">{formatWhen(m.timestamp)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Category breakdown */}
        <Card className="rounded-2xl border-border shadow-none lg:col-span-3">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-primary">Parts by category</CardTitle>
          </CardHeader>
          <CardContent>
            {categoryData.length === 0 ? (
              <p className="text-sm text-muted-foreground">No categories yet.</p>
            ) : (
              <ul className="space-y-3">
                {categoryData.map((cat) => {
                  const pct = Math.round((cat.value / (totalParts || 1)) * 100);
                  return (
                    <li key={cat.name}>
                      <a
                        href={adminHref("inventory", { category: cat.name })}
                        onClick={go("inventory", { category: cat.name })}
                        className="block rounded-lg p-1 -m-1 hover:bg-surface-subtle"
                      >
                        <div className="mb-1.5 flex items-center justify-between text-sm">
                          <span className="font-medium text-foreground">{cat.name}</span>
                          <span className="tabular-nums text-muted-foreground">{cat.value} part{cat.value !== 1 ? "s" : ""} · {pct}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-muted">
                          <div className="h-2 rounded-full bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Records */}
        <Card className="rounded-2xl border-border shadow-none lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-primary">Records</CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-3">
            {[
              { label: "Customers", value: customers.length, page: "customers" },
              { label: "Suppliers", value: suppliers.length, page: "suppliers" },
              { label: "Categories", value: categories.length, page: "settings" },
              { label: "Stock-out records", value: outgoingSales.length, page: "reports" },
            ].map((item) => (
              <a
                key={item.label}
                href={adminHref(item.page)}
                onClick={go(item.page)}
                className="flex min-h-11 items-center justify-between rounded-lg px-3 text-sm hover:bg-surface-subtle"
              >
                <span className="text-foreground">{item.label}</span>
                <span className="flex items-center gap-1 font-semibold tabular-nums text-primary">
                  {item.value}<ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                </span>
              </a>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
