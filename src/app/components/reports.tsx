import React, { useState, useMemo } from "react";
import {
  FileDown, BarChart3, Search, ScanLine, ArrowUpRight,
  ArrowDownToLine, Sliders, Snowflake, TrendingUp, TrendingDown,
  Calendar, Filter, RefreshCw,
} from "./icons";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "./ui/select";
import { useAuth } from "./auth-context";
import { supabase } from "../../lib/supabase";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";

export function Reports() {
  const { auditLogs } = useAuth();
  const [products, setProducts] = useState<any[]>([]);
  React.useEffect(() => {
    supabase.from('products').select('*').then(({ data }) => {
      if (data) {
        setProducts(data.map((db: any) => ({
          id: db.id, partNumber: db.part_number, name: db.name, trackingType: db.tracking_type, quantity: db.quantity, serialNumbers: db.serial_numbers || [], category: db.category, supplierName: db.supplier_name, lastUpdated: db.last_updated
        })));
      }
    });
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [dateRange, setDateRange] = useState("all");

  // ── Computed stats ─────────────────────────────────────────────
  const stockInEvents = auditLogs.filter((l) => l.action === "Stock-In");
  const stockOutEvents = auditLogs.filter((l) => l.action === "Stock-Out");
  const adjustmentEvents = auditLogs.filter((l) => l.action === "Adjustment");
  const frozenEvents = auditLogs.filter((l) => l.action === "Frozen");
  const releasedEvents = auditLogs.filter((l) => l.action === "Released");
  const cancelledEvents = auditLogs.filter((l) => l.action === "Cancelled");

  // ── Date helpers ───────────────────────────────────────────────
  const now = new Date();
  const getDateCutoff = () => {
    if (dateRange === "7d") return new Date(now.getTime() - 7 * 86400000);
    if (dateRange === "30d") return new Date(now.getTime() - 30 * 86400000);
    if (dateRange === "90d") return new Date(now.getTime() - 90 * 86400000);
    return null;
  };

  const formatTs = (ts: string) => {
    const d = new Date(ts);
    return {
      date: d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
      time: d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
    };
  };

  // ── Filtered logs ──────────────────────────────────────────────
  const query = searchQuery.toLowerCase().trim();
  const cutoff = getDateCutoff();

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      if (cutoff && new Date(log.timestamp) < cutoff) return false;
      const matchesSearch = !query ||
        log.itemName.toLowerCase().includes(query) ||
        log.userName.toLowerCase().includes(query) ||
        (log.customerName || "").toLowerCase().includes(query) ||
        (log.note || "").toLowerCase().includes(query) ||
        (() => {
          const p = products.find((pp) => pp.name.toLowerCase() === log.itemName.toLowerCase());
          return p ? p.partNumber.toLowerCase().includes(query) : false;
        })();
      const matchesAction = actionFilter === "all" || log.action === actionFilter;
      return matchesSearch && matchesAction;
    });
  }, [auditLogs, query, actionFilter, cutoff, products]);

  // ── Chart data: last 7 days activity ──────────────────────────
  const chartData = useMemo(() => {
    const days: { day: string; in: number; out: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const label = d.toLocaleDateString("en-US", { weekday: "short" });
      const dateStr = d.toDateString();
      days.push({
        day: label,
        in: auditLogs.filter((l) => l.action === "Stock-In" && new Date(l.timestamp).toDateString() === dateStr).length,
        out: auditLogs.filter((l) => l.action === "Stock-Out" && new Date(l.timestamp).toDateString() === dateStr).length,
      });
    }
    return days;
  }, [auditLogs]);

  // ── Top movers ─────────────────────────────────────────────────
  const topOutItems = useMemo(() => {
    const counts: Record<string, number> = {};
    stockOutEvents.forEach((l) => { counts[l.itemName] = (counts[l.itemName] || 0) + 1; });
    return Object.entries(counts).sort(([, a], [, b]) => b - a).slice(0, 6);
  }, [stockOutEvents]);

  const topInItems = useMemo(() => {
    const counts: Record<string, number> = {};
    stockInEvents.forEach((l) => { counts[l.itemName] = (counts[l.itemName] || 0) + 1; });
    return Object.entries(counts).sort(([, a], [, b]) => b - a).slice(0, 6);
  }, [stockInEvents]);

  const maxOut = topOutItems.length > 0 ? topOutItems[0][1] : 1;
  const maxIn = topInItems.length > 0 ? topInItems[0][1] : 1;

  // ── Action badge config ────────────────────────────────────────
  const actionConfig: Record<string, { label: string; dot: string; bg: string; text: string }> = {
    "Stock-In":   { label: "Stock In",   dot: "var(--success)", bg: "var(--success-soft)", text: "var(--success)" },
    "Stock-Out":  { label: "Stock Out",  dot: "var(--warning)", bg: "var(--warning-soft)", text: "var(--warning)" },
    "Adjustment": { label: "Adjustment", dot: "var(--primary-hover)", bg: "var(--background)", text: "var(--primary)" },
    "Frozen":     { label: "Frozen",     dot: "var(--info)", bg: "var(--info-soft)", text: "var(--info)" },
    "Released":   { label: "Released",   dot: "var(--success)", bg: "var(--success-soft)", text: "var(--success)" },
    "Cancelled":  { label: "Cancelled",  dot: "var(--muted-foreground)", bg: "var(--surface-subtle)", text: "var(--muted-foreground)" },
    "Created":    { label: "Created",    dot: "var(--purple)", bg: "var(--purple-soft)", text: "var(--purple)" },
    "Updated":    { label: "Updated",    dot: "var(--info)", bg: "var(--info-soft)", text: "var(--info)" },
    "Deleted":    { label: "Deleted",    dot: "var(--danger)", bg: "var(--danger-soft)", text: "var(--danger-strong)" },
  };

  const ActionBadge = ({ action }: { action: string }) => {
    const cfg = actionConfig[action] || { label: action, dot: "var(--muted-foreground)", bg: "var(--surface-subtle)", text: "var(--muted-foreground)" };
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap" style={{ background: cfg.bg, color: cfg.text }}>
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: cfg.dot }} />
        {cfg.label}
      </span>
    );
  };

  const ChangeBadge = ({ detail }: { detail: string }) => {
    const isPos = detail.startsWith("+");
    const isNeg = detail.startsWith("-");
    const bg = isPos ? "var(--success-soft)" : isNeg ? "var(--warning-soft)" : "var(--surface-subtle)";
    const color = isPos ? "var(--success)" : isNeg ? "var(--warning)" : "var(--muted-foreground)";
    return (
      <span className="font-mono text-xs px-2 py-1 rounded-lg font-semibold break-all" style={{ background: bg, color }}>
        {detail}
      </span>
    );
  };

  // ── Exports ────────────────────────────────────────────────────
  const exportToPDF = () => {
    const doc = new jsPDF();
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.src = "/logo.png";

    const generatePdf = (imgData?: HTMLImageElement) => {
      doc.setFillColor(10, 21, 101);
      doc.rect(0, 0, 220, 35, "F");
      
      if (imgData) {
        doc.addImage(imgData, "PNG", 14, 6, 20, 20);
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16);
        doc.text("GISSMATIC — Stock Movement Report", 40, 18);
        doc.setFontSize(9);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 40, 26);
      } else {
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16);
        doc.text("GISSMATIC — Stock Movement Report", 14, 15);
        doc.setFontSize(9);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 26);
      }
      
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.text("Summary", 14, 48);
      doc.setFontSize(9);
      doc.text(`Stock-In: ${stockInEvents.length} events`, 14, 56);
      doc.text(`Stock-Out: ${stockOutEvents.length} events`, 14, 62);
      doc.text(`Adjustments: ${adjustmentEvents.length} events`, 14, 68);
      doc.text(`Frozen: ${frozenEvents.length} events`, 14, 74);
      autoTable(doc, {
        startY: 82,
        head: [["Timestamp", "User", "Action", "Product", "Change", "Customer", "Reference/Note"]],
        body: filteredLogs.map((log) => {
          const { date, time } = formatTs(log.timestamp);
          return [`${date}\n${time}`, log.userName, log.action, log.itemName, log.changeDetail, log.customerName || "—", log.note || "—"];
        }),
        theme: "grid",
        headStyles: { fillColor: [10, 21, 101], textColor: 255, fontSize: 8 },
        styles: { fontSize: 7.5, cellPadding: 2 },
        columnStyles: { 0: { cellWidth: 22 }, 4: { fontStyle: "bold" } },
      });
      doc.save(`gissmatic-movements-${Date.now()}.pdf`);
    };

    img.onload = () => generatePdf(img);
    img.onerror = () => generatePdf();
  };

  const exportToExcel = () => {
    const data = filteredLogs.map((log) => {
      const { date, time } = formatTs(log.timestamp);
      return { Date: date, Time: time, User: log.userName, Email: log.userEmail, Action: log.action, Product: log.itemName, Change: log.changeDetail, Customer: log.customerName || "", "Reference/Note": log.note || "" };
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "Stock Movements");
    const summary = [
      ["GISSMATIC Stock Movement Report"], [""],
      ["Metric", "Value"],
      ["Total Parts", products.length],
      ["Stock-In Events", stockInEvents.length],
      ["Stock-Out Events", stockOutEvents.length],
      ["Adjustments", adjustmentEvents.length],
      ["Frozen Events", frozenEvents.length],
      ["Report Generated", new Date().toLocaleString()],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), "Summary");
    XLSX.writeFile(wb, `gissmatic-report-${Date.now()}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="lg:sticky lg:top-14 z-20 bg-background -mx-4 px-4 sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8 pt-1 lg:pt-6 pb-4 -mt-4 sm:-mt-5 lg:-mt-8 mb-2 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-primary">
            <BarChart3 className="h-7 w-7 text-brand" />
            Reports & Analytics
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {auditLogs.length} total events · {products.length} active products
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Button variant="outline" className="rounded-xl gap-2 border-slate-200 hover:border-primary hover:text-primary" onClick={exportToPDF}>
            <FileDown className="w-4 h-4" />PDF
          </Button>
          <Button className="rounded-xl gap-2 text-white bg-primary" onClick={exportToExcel}>
            <FileDown className="w-4 h-4" />Excel
          </Button>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: "Stock-In",    value: stockInEvents.length,   sub: "Inbound movements", Icon: ArrowDownToLine, accent: "var(--success)", lightBg: "var(--success-soft)", darkBg: "var(--success)" },
          { title: "Stock-Out",   value: stockOutEvents.length,  sub: "Outbound movements", Icon: ArrowUpRight,   accent: "var(--warning)", lightBg: "var(--warning-soft)", darkBg: "var(--warning)" },
          { title: "Frozen",      value: frozenEvents.length,    sub: `${releasedEvents.length} released · ${cancelledEvents.length} cancelled`, Icon: Snowflake, accent: "var(--info)", lightBg: "var(--info-soft)", darkBg: "var(--info)" },
          { title: "Adjustments", value: adjustmentEvents.length, sub: "Manual changes", Icon: Sliders, accent: "var(--purple)", lightBg: "var(--purple-soft)", darkBg: "var(--purple)" },
        ].map((s) => (
          <Card key={s.title} className="rounded-2xl border-0 shadow-sm overflow-hidden" style={{ background: `var(--tile-bg, ${s.lightBg})` }}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium" style={{ color: `var(--tile-title, ${s.accent})` }}>{s.title}</p>
                  <p className="font-bold text-2xl mt-0.5 text-slate-900 tabular-nums sap:text-3xl sap:font-normal">{s.value}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{s.sub}</p>
                </div>
                <div className="p-2.5 rounded-xl sap:hidden!" style={{ background: s.darkBg }}>
                  <s.Icon className="w-5 h-5 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── Chart + Top Movers ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Bar chart: 7-day activity */}
        <Card className="lg:col-span-2 rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2 text-primary">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                7-Day Activity
              </CardTitle>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: "var(--success)" }} />In</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: "var(--warning)" }} />Out</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pb-4">
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={2} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--muted)" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: "10px", border: "1px solid var(--border-subtle)", fontSize: "12px", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
                    cursor={{ fill: "var(--surface-subtle)" }}
                  />
                  <Bar dataKey="in" name="Stock-In" fill="var(--success)" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="out" name="Stock-Out" fill="var(--warning)" radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Top Out Movers */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <TrendingDown className="w-4 h-4 text-orange-400" />
              Top Out-Stock Items
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topOutItems.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No stock-out events recorded</p>
            ) : (
              topOutItems.map(([item, count], i) => (
                <div key={item} className="flex items-center gap-2.5">
                  <span className="text-xs font-bold w-4 text-muted-foreground shrink-0">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-700 truncate">{item}</p>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                      <div className="h-full rounded-full" style={{ width: `${Math.round((count / maxOut) * 100)}%`, background: "var(--warning)" }} />
                    </div>
                  </div>
                  <span className="text-xs font-semibold shrink-0 text-orange-600">{count}×</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Activity log table ── */}
      <Card className="rounded-2xl border-slate-100 shadow-sm">
        <CardHeader className="pb-0">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base text-primary">
                Movement Log
              </CardTitle>
              <span className="text-xs text-muted-foreground bg-slate-100 px-2.5 py-1 rounded-full">
                {filteredLogs.length} record{filteredLogs.length !== 1 ? "s" : ""}
              </span>
            </div>
            {/* Filter bar */}
            <div className="flex flex-col sm:flex-row gap-2 pb-3 border-b border-slate-100">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search product, user, customer, note…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 rounded-xl border-slate-200 w-full"
                />
              </div>
              <div className="flex gap-2">
                <Select value={actionFilter} onValueChange={setActionFilter}>
                  <SelectTrigger className="rounded-xl w-36 border-slate-200 shrink-0">
                    <Filter className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                    <SelectValue placeholder="Action" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Actions</SelectItem>
                    <SelectItem value="Stock-In">Stock-In</SelectItem>
                    <SelectItem value="Stock-Out">Stock-Out</SelectItem>
                    <SelectItem value="Frozen">Frozen</SelectItem>
                    <SelectItem value="Released">Released</SelectItem>
                    <SelectItem value="Cancelled">Cancelled</SelectItem>
                    <SelectItem value="Adjustment">Adjustment</SelectItem>
                    <SelectItem value="Created">Created</SelectItem>
                    <SelectItem value="Updated">Updated</SelectItem>
                    <SelectItem value="Deleted">Deleted</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={dateRange} onValueChange={setDateRange}>
                  <SelectTrigger className="rounded-xl w-32 border-slate-200 shrink-0">
                    <Calendar className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                    <SelectValue placeholder="Date" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Time</SelectItem>
                    <SelectItem value="7d">Last 7 days</SelectItem>
                    <SelectItem value="30d">Last 30 days</SelectItem>
                    <SelectItem value="90d">Last 90 days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-surface-subtle">
                  {["Date / Time", "By", "Action", "Product", "Change", "Customer", "Note"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-14 text-muted-foreground">
                      <ScanLine className="w-10 h-10 mx-auto mb-2 opacity-20" />
                      <p>{query || actionFilter !== "all" ? "No records match your filters" : "No stock movements recorded yet"}</p>
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => {
                    const { date, time } = formatTs(log.timestamp);
                    const partNumber = products.find((p) => p.name === log.itemName)?.partNumber;
                    return (
                      <tr key={log.id} className="border-b border-slate-50 hover:bg-surface-subtle transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="text-sm font-medium text-slate-800">{date}</p>
                          <p className="text-xs text-muted-foreground">{time}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-slate-800 whitespace-nowrap">{log.userName}</p>
                          <p className="text-xs text-muted-foreground truncate max-w-28">{log.userEmail}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <ActionBadge action={log.action} />
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-slate-800 max-w-36 truncate">{log.itemName}</p>
                          {partNumber && <p className="text-xs text-muted-foreground font-mono">{partNumber}</p>}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <ChangeBadge detail={log.changeDetail} />
                        </td>
                        <td className="px-4 py-3">
                          {log.customerName ? (
                            <div className="flex items-center gap-1.5">
                              <div className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 text-xs font-bold bg-brand-soft text-success">
                                {log.customerName.charAt(0)}
                              </div>
                              <span className="text-sm text-slate-700 truncate max-w-24">{log.customerName}</span>
                            </div>
                          ) : (
                            <span className="text-slate-300 text-sm">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          {log.note ? (
                            <span className="text-sm text-slate-600 truncate block max-w-32" title={log.note}>{log.note}</span>
                          ) : (
                            <span className="text-slate-300 text-sm">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ── Bottom analytics: Top In + Product activity ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top Stock-In Items */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <TrendingUp className="w-4 h-4 text-green-500" />
              Top Stock-In Items
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topInItems.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No stock-in events recorded</p>
            ) : (
              topInItems.map(([item, count], i) => (
                <div key={item} className="flex items-center gap-2.5">
                  <span className="text-xs font-bold w-4 text-muted-foreground shrink-0">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-700 truncate">{item}</p>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                      <div className="h-full rounded-full" style={{ width: `${Math.round((count / maxIn) * 100)}%`, background: "var(--success)" }} />
                    </div>
                  </div>
                  <span className="text-xs font-semibold shrink-0 text-green-600">{count}×</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Category distribution */}
        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <Sliders className="w-4 h-4 text-muted-foreground" />
              Inventory by Category
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {Array.from(new Set(products.map((p) => p.category))).map((cat) => {
              const items = products.filter((p) => p.category === cat);
              const units = items.reduce((s, p) => s + p.quantity, 0);
              const pct = products.length > 0 ? Math.round((items.length / products.length) * 100) : 0;
              return (
                <div key={cat} className="flex items-center gap-2.5">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-medium text-slate-700 truncate">{cat}</p>
                      <span className="text-xs text-muted-foreground shrink-0 ml-2">{items.length} part{items.length !== 1 ? "s" : ""}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: "var(--primary)" }} />
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-muted-foreground shrink-0 w-14 text-right">{units.toLocaleString()} u</span>
                </div>
              );
            })}
            {products.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No products in inventory</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
