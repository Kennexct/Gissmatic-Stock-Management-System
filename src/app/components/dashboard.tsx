import React, { useState } from "react";
import {
  Package, AlertTriangle, TrendingDown, Boxes, Snowflake,
  Plus, ArrowUpRight, Clock, Package2, List, ChevronRight, X, CheckCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { useAuth } from "./auth-context";
import { useQuickActions } from "./global-actions";
import { Skeleton } from "./ui/skeleton";
import { Product } from "../../lib/types";
import {
  ResponsiveContainer, Tooltip, Legend,
  AreaChart, Area, XAxis, YAxis, CartesianGrid
} from "recharts";
import { motion } from "motion/react";
import { useDashboardStats } from "../../lib/hooks/useDashboardStats";

interface DashboardProps {
  onNavigate?: (page: string) => void;
}

// ── Quick-view Modal for clicked stat card ────────────────────────
function StatDetailModal({
  title,
  items,
  onClose,
}: {
  title: string;
  items: { label: string; sublabel?: string; badge?: string; badgeColor?: string }[];
  onClose: () => void;
}) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900">{title}</h3>
          <button onClick={onClose} aria-label="Close" autoFocus className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 px-5 py-3 space-y-2">
          {items.length === 0 ? (
            <p className="text-center text-muted-foreground py-8 text-sm">No items to display</p>
          ) : (
            items.map((item, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                <div>
                  <p className="text-sm font-medium text-slate-800">{item.label}</p>
                  {item.sublabel && <p className="text-xs text-muted-foreground font-mono">{item.sublabel}</p>}
                </div>
                {item.badge && (
                  <span
                    className="text-xs font-semibold px-2.5 py-1 rounded-full"
                    style={{ background: item.badgeColor || "var(--background)", color: "var(--primary)" }}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
        <div className="px-5 py-4 border-t border-slate-100">
          <button onClick={onClose} className="w-full text-center text-sm font-medium text-muted-foreground hover:text-slate-800 transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function Dashboard({ onNavigate }: DashboardProps) {
  const { auditLogs, outgoingSales, frozenStocks, currentUser, getUserPermissions, customers, suppliers, categories } = useAuth();
  const quickActions = useQuickActions();
  const { totalParts, outOfStock, totalUnits, categoryData, lowStockProducts, isLoading: statsLoading } = useDashboardStats();

  // ── Chart Data Calculations ─────────────────────────────────────
  

  // 2. Movement Trend (Last 7 Days)
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.toISOString().split('T')[0];
  }).reverse();

  const trendData = last7Days.map(date => {
    const ins = (auditLogs || []).filter(l => l.timestamp.startsWith(date) && (l.action === "Stock-In" || l.action === "Created")).length;
    const outs = (outgoingSales || []).filter(s => s.timestamp.startsWith(date)).length;
    return { date: date.split('-').slice(1).join('/'), ins, outs };
  });

  const isSuperAdmin = currentUser?.role === "superadmin";
  const perms = currentUser ? getUserPermissions(currentUser.id) : null;
  const canAdd = isSuperAdmin || (perms?.showQuickAddStock ?? false);
  const canOut = isSuperAdmin || (perms?.showQuickOutStock ?? false);
  const canFreeze = isSuperAdmin || (perms?.canFreezeStock ?? false);

  const recentMovements = outgoingSales.slice(0, 6);

  const [modalContent, setModalContent] = useState<{ title: string; items: any[] } | null>(null);

  const statCards = [
    {
      title: "Total Parts",
      value: totalParts,
      sub: "Unique part numbers",
      Icon: Package,
      iconBg: "var(--primary-soft)",
      iconColor: "var(--primary)",
      onClick: undefined as (() => void) | undefined,
    },
    {
      title: "Out of Stock",
      value: outOfStock,
      sub: "Zero stock items",
      Icon: AlertTriangle,
      iconBg: "var(--warning-soft)",
      iconColor: "var(--warning)",
      valueColor: outOfStock > 0 ? "var(--warning)" : undefined,
      onClick: undefined as (() => void) | undefined,
    },
    {
      title: "Total Units",
      value: totalUnits.toLocaleString(),
      sub: "Available stock",
      Icon: Boxes,
      iconBg: "var(--success-soft)",
      iconColor: "var(--success)",
      onClick: undefined as (() => void) | undefined,
    },
    {
      title: "Frozen Stock",
      value: frozenStocks.length,
      sub: "Awaiting release",
      Icon: Snowflake,
      iconBg: "var(--info-soft)",
      iconColor: "var(--info)",
      valueColor: frozenStocks.length > 0 ? "var(--info)" : undefined,
      onClick: () => setModalContent({
        title: "Frozen Stock Items",
        items: frozenStocks.map((f) => ({
          label: f.productName,
          sublabel: f.partNumber,
          badge: f.trackingType === "SN" ? `${f.serialNumbers.length} SN` : `${f.quantity} QTY`,
          badgeColor: "var(--info-soft)",
        })),
      }),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-background -mx-4 px-4 sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8 pt-20 lg:pt-8 pb-4 -mt-4 sm:-mt-5 lg:-mt-8 mb-4 border-b border-slate-200/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 style={{ color: "var(--primary)" }}>Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canAdd && (
            <Button
              onClick={() => quickActions?.openAddStock()}
              className="rounded-xl gap-2 text-white"
              style={{ background: "var(--primary)" }}
            >
              <Plus className="w-4 h-4" />Add Stock
            </Button>
          )}
          {canOut && (
            <Button
              onClick={() => quickActions?.openOutStock()}
              className="rounded-xl gap-2 font-semibold"
              style={{ background: "var(--brand)", color: "var(--brand-foreground)" }}
            >
              <ArrowUpRight className="w-4 h-4" />Out Stock
            </Button>
          )}
          {canFreeze && frozenStocks.length > 0 && (
            <Button
              onClick={() => quickActions?.openFreezeList()}
              variant="outline"
              className="rounded-xl gap-2 border-sky-200 text-sky-800 hover:bg-sky-50 relative"
            >
              <Snowflake className="w-4 h-4" />Freeze List
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full text-xs font-bold flex items-center justify-center bg-sky-800 text-white">
                {frozenStocks.length}
              </span>
            </Button>
          )}
        </div>
      </div>

      {/* Stats — clickable cards */}
      <motion.div 
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, staggerChildren: 0.1 }}
      >
        {statsLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-3">
              <div className="flex justify-between items-start">
                <div className="space-y-2"><Skeleton className="h-4 w-20" /><Skeleton className="h-6 w-12" /></div>
                <Skeleton className="h-10 w-10 rounded-xl" />
              </div>
              <Skeleton className="h-3 w-24" />
            </div>
          ))
        ) : statCards.map((s) => {
          const body = (
            <div className="p-5">
              <div className="flex items-start justify-between">
                <div className="space-y-0.5 min-w-0 flex-1">
                  <p className="text-muted-foreground text-sm">{s.title}</p>
                  <p className="font-semibold text-xl" style={{ color: s.valueColor || "var(--primary)" }}>{s.value}</p>
                  <p className="text-muted-foreground text-xs">{s.sub}</p>
                </div>
                <div className="p-2.5 rounded-xl shrink-0" style={{ background: s.iconBg }}>
                  <s.Icon className="w-5 h-5" style={{ color: s.iconColor }} />
                </div>
              </div>
              {s.onClick && (
                <div className="mt-3 flex items-center gap-1">
                  <span className="text-xs font-medium text-success">View list</span>
                  <ChevronRight className="w-3 h-3 text-success" aria-hidden="true" />
                </div>
              )}
            </div>
          );
          return s.onClick ? (
            <button
              key={s.title}
              onClick={s.onClick}
              className="text-left rounded-2xl border border-slate-200 bg-white transition-colors hover:border-primary-border"
            >
              {body}
            </button>
          ) : (
            <div key={s.title} className="rounded-2xl border border-slate-200 bg-white">
              {body}
            </div>
          );
        })}
      </motion.div>

      {/* Movement Trend Chart */}
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2, duration: 0.5 }}>
        <Card className="rounded-2xl border-slate-100 shadow-sm overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-primary">Stock movements per day, last 7 days</CardTitle>
          </CardHeader>
          <CardContent className="h-64 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="colorIns" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorOuts" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--brand)" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="var(--brand)" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--muted)" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: 'var(--muted-foreground)', fontSize: 11}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: 'var(--muted-foreground)', fontSize: 11}} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  itemStyle={{ fontSize: '12px', fontWeight: 600 }}
                />
                <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="ins" stroke="var(--primary)" strokeWidth={3} fillOpacity={1} fill="url(#colorIns)" name="Stock-In" />
                <Area type="monotone" dataKey="outs" stroke="var(--brand)" strokeWidth={3} fillOpacity={1} fill="url(#colorOuts)" name="Stock-Out" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Stock Movements */}
        <Card className="lg:col-span-2 rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base text-primary">
                <Clock className="w-4 h-4 text-muted-foreground" />
                Recent Stock Movements
              </CardTitle>
              {onNavigate && (
                <button onClick={() => onNavigate("reports")} className="text-sm hover:underline text-success">View all</button>
              )}
            </div>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {recentMovements.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Package2 className="w-10 h-10 mx-auto mb-2 opacity-20" />
                <p className="text-sm">No movements yet — use Out Stock to get started</p>
                {canOut && (
                  <button onClick={() => quickActions?.openOutStock()} className="mt-3 text-sm font-medium hover:underline text-success">
                    + Record first movement
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentMovements.map((sale) => (
                  <div key={sale.id} className="px-6 py-3.5 flex items-center justify-between hover:bg-surface-subtle transition-colors gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-warning-soft">
                        <TrendingDown className="w-4 h-4 text-warning" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{sale.productName}</p>
                        <p className="text-xs text-muted-foreground">
                          {sale.customerName !== "—" ? `${sale.customerName} · ` : ""}
                          {sale.trackingType === "SN"
                            ? `${sale.quantity} SN${sale.quantity > 1 ? "s" : ""}`
                            : `${sale.quantity} unit${sale.quantity > 1 ? "s" : ""}`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono text-muted-foreground">{sale.partNumber}</p>
                      <p className="text-xs text-muted-foreground">{new Date(sale.timestamp).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right column */}
        <div className="space-y-4">
          {/* System overview — clickable items */}
          <Card className="rounded-2xl border-slate-100 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base text-primary">Records</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">

              <div className="space-y-1">
              {[
                { label: "Customers", value: customers.length, page: "customers" },
                { label: "Suppliers", value: suppliers.length, page: "suppliers" },
                { label: "Categories", value: categories.length, page: "settings" },
                { label: "Stock-out records", value: outgoingSales.length, page: "reports" },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => item.page && onNavigate?.(item.page)}
                  className={`w-full flex items-center justify-between py-2 px-2 rounded-lg border-b border-slate-100 last:border-0 transition-colors ${item.page ? "hover:bg-slate-50 cursor-pointer" : "cursor-default"}`}
                >
                  <span className="text-sm text-slate-600">{item.label}</span>
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-sm text-primary">{item.value}</span>
                    {item.page && <ChevronRight className="w-3 h-3 text-slate-300" />}
                  </div>
                </button>
              ))}
              </div>
            </CardContent>
          </Card>

          {/* Frozen stock alert */}
          {frozenStocks.length > 0 && (
            <Card className="rounded-2xl shadow-sm border-info-border bg-info-soft">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-sky-800">
                  <Snowflake className="w-4 h-4" />
                  Frozen Stock ({frozenStocks.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {frozenStocks.slice(0, 4).map((f) => (
                  <div key={f.id} className="flex items-center justify-between bg-white/80 p-2.5 rounded-xl border border-sky-100">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate max-w-28">{f.productName}</p>
                      <p className="text-xs text-muted-foreground">{f.frozenBy}</p>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full shrink-0 bg-info-soft text-info border border-info-border">
                      {f.trackingType === "SN" ? `${f.serialNumbers.length} SN` : `${f.quantity} QTY`}
                    </span>
                  </div>
                ))}
                {canFreeze && (
                  <button
                    onClick={() => quickActions?.openFreezeList()}
                    className="w-full text-center text-xs font-medium py-1.5 rounded-xl hover:bg-sky-100 transition-colors text-sky-700 mt-1"
                  >
                    <List className="w-3 h-3 inline mr-1" />View all frozen stock
                  </button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Low / out of stock alert */}
          {lowStockProducts.length > 0 && (
            <Card className="rounded-2xl shadow-sm border-warning-border bg-warning-soft">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-warning">
                  <AlertTriangle className="w-4 h-4" />
                  Low / Zero Stock ({lowStockProducts.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {statsLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 border-b border-slate-50 pb-4 last:border-0 last:pb-0">
                    <Skeleton className="w-10 h-10 rounded-xl" />
                    <div className="flex-1 space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-20" /></div>
                    <Skeleton className="w-16 h-6 rounded-full" />
                  </div>
                ))
              ) : lowStockProducts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle className="w-8 h-8 mx-auto mb-2 opacity-20" />
                  <p className="text-sm">All products are well stocked</p>
                </div>
              ) : (
                lowStockProducts.map((p) => (
                  <div key={p.id} className="flex items-center gap-4 border-b border-slate-50 pb-4 last:border-0 last:pb-0 hover:bg-slate-50/50 p-2 -mx-2 rounded-xl transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5 text-orange-500" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground font-mono mt-0.5">{p.part_number}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold" style={{ background: p.quantity === 0 ? "var(--danger-soft)" : "var(--warning-soft)", color: p.quantity === 0 ? "var(--danger)" : "var(--warning)" }}>
                        {p.quantity} {p.tracking_type === "SN" ? "SN" : "QTY"}
                      </span>
                    </div>
                  </div>
                ))
              )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Category breakdown */}
      <Card className="rounded-2xl border-slate-100 shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="text-base text-primary">Category Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categoryData.map((cat) => {
              const pct = Math.round((cat.value / totalParts) * 100) || 0;
              return (
                <button
                  key={cat.name}
                  onClick={() => onNavigate?.("inventory")}
                  className="bg-surface-subtle rounded-xl p-4 border border-slate-100 text-left hover:border-primary-border hover:shadow-sm transition-all"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-slate-700">{cat.name}</span>
                    <span className="text-xs text-muted-foreground">{cat.value} part{cat.value !== 1 ? "s" : ""}</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-1.5 mb-2">
                    <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: "var(--primary)" }} />
                  </div>
                  <p className="text-xs text-muted-foreground">{pct}%</p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Stat detail modal */}
      {modalContent && (
        <StatDetailModal
          title={modalContent.title}
          items={modalContent.items}
          onClose={() => setModalContent(null)}
        />
      )}
    </div>
  );
}
