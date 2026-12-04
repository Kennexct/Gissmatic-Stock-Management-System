import React, { useEffect, useState } from "react";
import { Search, Plus, Package2, AlertTriangle, Pencil, ChevronDown, ChevronUp, FileSpreadsheet, Download, Trash2, FileText } from "./icons";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { useAuth } from "./auth-context";
import { useQuickActions } from "./global-actions";
import { useCrudProgress } from "./crud-progress";
import { Product } from "../../lib/types";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Skeleton } from "./ui/skeleton";
import { Checkbox } from "./ui/checkbox";
import { motion } from "motion/react";
import { useProducts } from "../../lib/hooks/useProducts";
import { supabase } from "../../lib/supabase";
import { AddNewProductModal, EditProductModal } from "./inventory-product-modals";
import { ImportProductsModal } from "./inventory-import-modal";
import { InventoryFilters, InventoryFilterValues, StockStatusBadge } from "./inventory-filters";
import { replaceParams } from "./use-hash-route";

// ── Main Inventory Component ───────────────────────────────────────
export function Inventory({ routeParams }: { routeParams?: URLSearchParams }) {
  const { currentUser, getUserPermissions, categories } = useAuth();
  const quickActions = useQuickActions();
  const crud = useCrudProgress();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean; title: string; desc: string; action: string; onConfirm: () => void;
  } | null>(null);

  const requestConfirm = (title: string, desc: string, action: string, onConfirm: () => void) => {
    setConfirmConfig({ isOpen: true, title, desc, action, onConfirm });
  };

  const isSuperAdmin = currentUser?.role === "superadmin";
  const perms = currentUser ? getUserPermissions(currentUser.id) : null;
  const canAdd = isSuperAdmin || (perms?.canAddStock ?? false);
  const canEdit = isSuperAdmin || (perms?.canStockIn ?? false); // use canStockIn as proxy for edit access
  const canImport = isSuperAdmin || (perms?.canImportProducts ?? false);

  // Search text and filters live in the URL (#admin/inventory?q=…&status=low) so they survive
  // refresh, Back, and links from the dashboard.
  const filters: InventoryFilterValues = {
    q: routeParams?.get("q") || "",
    status: routeParams?.get("status") || "",
    category: routeParams?.get("category") || "",
    type: routeParams?.get("type") || "",
  };
  const [searchInput, setSearchInput] = useState(filters.q);
  const hasFilters = !!(filters.q || filters.status || filters.category || filters.type);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const updateFilters = (patch: Partial<InventoryFilterValues>) => {
    replaceParams({ ...filters, ...patch });
    setPage(1);
  };

  // Follow outside changes to ?q= (quick search, Back button).
  useEffect(() => { setSearchInput(filters.q); }, [filters.q]);
  // Push typed search text to the URL after a short pause.
  useEffect(() => {
    if (searchInput === filters.q) return;
    const t = setTimeout(() => updateFilters({ q: searchInput }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const { products: filteredProducts, totalCount, isLoading, refetch } = useProducts({
    page,
    pageSize,
    searchQuery: filters.q,
    category: filters.category,
    trackingType: filters.type,
    stockStatus: filters.status,
  });

  const totalStock = filteredProducts.reduce((a, p) => a + p.quantity, 0);

  const exportToExcel = () => {
    const data = filteredProducts.map(p => ({
      "Part Number": p.partNumber,
      "Product Name": p.name,
      "Category": p.category,
      "Supplier": p.supplierName,
      "Tracking Type": p.trackingType,
      "Stock Level": p.quantity,
      "Serial Numbers": p.serialNumbers.join(", "),
      "Last Updated": new Date(p.lastUpdated).toLocaleDateString()
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Inventory");
    XLSX.writeFile(wb, `Inventory_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.setTextColor(10, 21, 101); // var(--primary)
    doc.text("Gissmatic Inventory Report", 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30);
    doc.text(`Total Items: ${totalCount} | Total Units: ${totalStock}`, 14, 36);

    const tableData = filteredProducts.map(p => [
      p.partNumber,
      p.name,
      p.category,
      p.trackingType,
      p.quantity.toString()
    ]);

    autoTable(doc, {
      startY: 45,
      head: [["PN", "Name", "Category", "Type", "Stock"]],
      body: tableData,
      headStyles: { fillColor: [10, 21, 101], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [248, 251, 255] },
    });

    doc.save(`Inventory_Report_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="lg:sticky lg:top-14 z-20 bg-background -mx-4 px-4 sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8 pt-1 lg:pt-6 pb-4 -mt-4 sm:-mt-5 lg:-mt-8 mb-2 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-primary">Inventory</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {totalCount} part{totalCount !== 1 ? "s" : ""} · {totalStock.toLocaleString()} total units
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="header" className="border-slate-200 text-slate-600">
                <Download className="w-4 h-4" /> Export Report
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 rounded-xl">
              <DropdownMenuItem onClick={exportToExcel} className="gap-2 cursor-pointer">
                <FileSpreadsheet className="w-4 h-4 text-green-600" />
                <span>Export as Excel</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportToPDF} className="gap-2 cursor-pointer">
                <FileText className="w-4 h-4 text-red-600" />
                <span>Export as PDF</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {canImport && (
            <Button
              onClick={() => setIsImportOpen(true)}
              variant="outline"
              size="header"
              className="border-slate-200"
            >
              <Download className="w-4 h-4" />Import
            </Button>
          )}
          {canAdd && (
            <Button
              onClick={() => setIsAddOpen(true)}
              size="header"
              className="text-white"
              style={{ background: "var(--primary)" }}
            >
              <Plus className="w-4 h-4" />Add New Product
            </Button>
          )}
        </div>
      </div>

      <InventoryFilters
        searchInput={searchInput}
        onSearchInput={setSearchInput}
        values={filters}
        categories={categories}
        onChange={updateFilters}
      />

      {/* Bulk Actions Floating Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-primary text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-6 animate-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-center gap-2 border-r border-white/20 pr-6">
            <span className="bg-white/20 px-2 py-0.5 rounded text-xs font-bold">{selectedIds.length}</span>
            <span className="text-sm font-medium">Items Selected</span>
          </div>
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              className="text-white hover:bg-white/10 rounded-xl h-9"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </Button>
            {isSuperAdmin && (
              <Button 
                variant="destructive" 
                className="bg-red-500 hover:bg-red-600 rounded-xl h-9 gap-2"
                onClick={() => {
                  requestConfirm(
                    "Bulk Delete",
                    `Are you sure you want to delete ${selectedIds.length} items? This action is permanent.`,
                    `Delete ${selectedIds.length} Items`,
                    async () => {
                      const opId = crud.startOperation("delete", `Deleting ${selectedIds.length} items…`);
                      try {
                        const { error } = await supabase.from('products').delete().in('id', selectedIds);
                        if (error) throw new Error(error.message);
                        setSelectedIds([]);
                        crud.completeOperation(opId, `${selectedIds.length} items deleted`);
                        refetch();
                      } catch {
                        crud.failOperation(opId, "Failed to delete some items");
                      }
                    }
                  );
                }}
              >
                <Trash2 className="w-4 h-4" /> Delete Selected
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Data Presentation */}
      <motion.div 
        className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-b border-slate-100 bg-surface-subtle">
              <TableHead className="w-12 text-center">
                <Checkbox 
                  checked={selectedIds.length === filteredProducts.length && filteredProducts.length > 0} 
                  onCheckedChange={(checked) => {
                    setSelectedIds(checked ? filteredProducts.map(p => p.id) : []);
                  }}
                  className="rounded-md border-slate-300"
                />
              </TableHead>
              <TableHead className="text-muted-foreground font-medium">Product</TableHead>
              <TableHead className="text-muted-foreground font-medium">Part Number</TableHead>
              <TableHead className="text-muted-foreground font-medium hidden md:table-cell">Category</TableHead>
              <TableHead className="text-muted-foreground font-medium hidden lg:table-cell">Supplier</TableHead>
              <TableHead className="text-muted-foreground font-medium">Tracking</TableHead>
              <TableHead className="text-muted-foreground font-medium text-right">Stock</TableHead>
              <TableHead className="text-muted-foreground font-medium">Status</TableHead>
              <TableHead className="text-muted-foreground font-medium text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell className="w-12"><Skeleton className="h-4 w-4 mx-auto rounded" /></TableCell>
                  <TableCell><div className="flex items-center gap-2.5"><Skeleton className="h-9 w-9 rounded-lg" /><div className="space-y-1"><Skeleton className="h-4 w-24" /><Skeleton className="h-3 w-16" /></div></div></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-16 rounded-lg" /></TableCell>
                  <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-12 rounded-lg" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-8 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-16 ml-auto rounded-lg" /></TableCell>
                </TableRow>
              ))
            ) : filteredProducts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-16 text-muted-foreground">
                  <Package2 className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p>{hasFilters ? "No products match these filters" : "No products yet. Add your first product to get started."}</p>
                  {canAdd && !hasFilters && (
                    <button
                      onClick={() => setIsAddOpen(true)}
                      className="mt-3 text-sm font-medium hover:underline"
                      style={{ color: "var(--success)" }}
                    >
                      + Add New Product
                    </button>
                  )}
                </TableCell>
              </TableRow>
            ) : (
              filteredProducts.map((product) => {
                const isOutOfStock = product.quantity === 0;
                return (
                  <React.Fragment key={product.id}>
                  <TableRow className="border-b border-slate-50 hover:bg-surface-subtle transition-colors">
                    <TableCell className="w-12 text-center">
                      <Checkbox 
                        checked={selectedIds.includes(product.id)}
                        onCheckedChange={(checked) => {
                          setSelectedIds(prev => checked ? [...prev, product.id] : prev.filter(id => id !== product.id));
                        }}
                        className="rounded-md border-slate-200"
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-9 h-9 rounded-lg object-cover shrink-0 border border-slate-100"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center bg-background">
                            <Package2 className="w-4 h-4 text-primary" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate max-w-64" title={product.name}>{product.name}</p>
                          {product.description && (
                            <p className="text-xs text-muted-foreground truncate max-w-64">{product.description}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="font-mono text-sm whitespace-nowrap text-slate-700">{product.partNumber}</p>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium bg-primary-soft text-primary">
                        {product.category}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600 max-w-28 truncate hidden lg:table-cell">{product.supplierName}</TableCell>
                    <TableCell>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold"
                        style={{
                          background: product.trackingType === "SN" ? "var(--background)" : "var(--success-soft)",
                          color: product.trackingType === "SN" ? "var(--primary)" : "var(--success)",
                        }}
                      >
                        {product.trackingType === "SN" ? "Serial" : "Qty"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      {product.trackingType === "SN" ? (
                        <button
                          onClick={() => setExpandedRowId(expandedRowId === product.id ? null : product.id)}
                          className="inline-flex items-center justify-end w-full gap-1.5 whitespace-nowrap font-semibold tabular-nums cursor-pointer hover:opacity-80 transition-opacity"
                          aria-expanded={expandedRowId === product.id}
                          aria-label={`${product.serialNumbers.length} serial numbers, show list`}
                          style={{ color: isOutOfStock ? "var(--danger)" : "var(--figure, var(--primary))" }}
                        >
                          {product.serialNumbers.length} SN
                          {expandedRowId === product.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      ) : (
                        <span className="font-semibold" style={{ color: isOutOfStock ? "var(--danger)" : "var(--figure, var(--primary))" }}>
                          {product.quantity}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StockStatusBadge quantity={product.quantity} />
                    </TableCell>
                    <TableCell className="text-right">
                      <button
                        onClick={() => setEditProduct(product)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border hover:shadow-sm"
                        style={{ background: "var(--row-action-bg, var(--background))", color: "var(--primary)", borderColor: "var(--row-action-border, var(--primary-border))" }}
                        title="Edit product"
                      >
                        <Pencil className="h-3 w-3" />Edit
                      </button>
                    </TableCell>
                  </TableRow>
                  {expandedRowId === product.id && product.trackingType === "SN" && (
                    <TableRow className="bg-slate-50/50 hover:bg-slate-50/50">
                      <TableCell colSpan={9} className="p-0 border-b border-slate-100">
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          className="px-6 py-4 pl-[72px]"
                        >
                          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Serial Numbers in Stock ({product.serialNumbers.length})</p>
                          {product.serialNumbers.length === 0 ? (
                            <p className="text-sm text-muted-foreground italic">No serial numbers available.</p>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {product.serialNumbers.map((sn, idx) => (
                                <span key={idx} className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-mono shadow-sm border" style={{ background: "#ffffff", color: "var(--primary)", borderColor: "var(--border-subtle)" }}>
                                  {sn}
                                </span>
                              ))}
                            </div>
                          )}
                        </motion.div>
                      </TableCell>
                    </TableRow>
                  )}
                  </React.Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
        </div>

        {/* Desktop Pagination Controls */}
        {totalCount > pageSize && (
          <div className="hidden md:flex items-center justify-between py-4 px-6 border-t border-slate-100 bg-slate-50/50">
            <p className="text-sm text-muted-foreground font-medium">
              Showing <span className="font-bold text-primary">{(page - 1) * pageSize + 1}</span> to <span className="font-bold text-primary">{Math.min(page * pageSize, totalCount)}</span> of <span className="font-bold text-primary">{totalCount}</span> entries
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="rounded-xl h-9 px-4" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
              <Button variant="outline" size="sm" className="rounded-xl h-9 px-4" onClick={() => setPage(p => p + 1)} disabled={page * pageSize >= totalCount}>Next</Button>
            </div>
          </div>
        )}

        {/* Mobile Card View */}
        <div className="grid grid-cols-1 gap-3 p-3 md:hidden bg-slate-50/50">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 space-y-3">
                <div className="flex gap-3">
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <div className="space-y-2 flex-1"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
                </div>
              </div>
            ))
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground bg-white rounded-xl border border-slate-100">
              <Package2 className="w-10 h-10 mx-auto mb-2 opacity-20" />
              <p className="text-sm">{hasFilters ? "No products match these filters" : "No products yet"}</p>
            </div>
          ) : (
            filteredProducts.map((product) => {
              const isOutOfStock = product.quantity === 0;
              return (
                <div key={product.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Checkbox 
                        checked={selectedIds.includes(product.id)}
                        onCheckedChange={(checked) => {
                          setSelectedIds(prev => checked ? [...prev, product.id] : prev.filter(id => id !== product.id));
                        }}
                        className="rounded-md border-slate-300 mt-0.5"
                      />
                      {product.imageUrl ? (
                        <img src={product.imageUrl} alt={product.name} className="w-10 h-10 rounded-lg object-cover shrink-0 border border-slate-100" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                      ) : (
                        <div className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center bg-background">
                          <Package2 className="w-5 h-5 text-primary" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{product.name}</p>
                        <p className="font-mono text-xs text-muted-foreground truncate">{product.partNumber}</p>
                      </div>
                    </div>
                    <button onClick={() => setEditProduct(product)} className="p-1.5 rounded-lg border border-slate-200 text-muted-foreground hover:bg-slate-50">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    <div className="bg-slate-50 p-2 rounded-lg">
                      <p className="text-xs uppercase font-bold text-muted-foreground mb-0.5">Category</p>
                      <p className="text-xs font-medium text-slate-700 truncate">{product.category}</p>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg">
                      <p className="text-xs uppercase font-bold text-muted-foreground mb-0.5">Stock</p>
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          {product.trackingType === "SN" ? (
                            <button
                              onClick={() => setExpandedRowId(expandedRowId === product.id ? null : product.id)}
                              className="text-xs font-bold inline-flex items-center gap-1 hover:opacity-80"
                              style={{ color: isOutOfStock ? "var(--danger)" : "var(--figure, var(--primary))" }}
                            >
                              {product.serialNumbers.length} SN
                              {expandedRowId === product.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          ) : (
                            <span className="text-xs font-bold" style={{ color: isOutOfStock ? "var(--danger)" : "var(--figure, var(--primary))" }}>
                              {product.quantity}
                            </span>
                          )}
                          <StockStatusBadge quantity={product.quantity} className="px-2 py-0.5" />
                        </div>
                      </div>
                    </div>
                  </div>
                  {expandedRowId === product.id && product.trackingType === "SN" && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      className="mt-1 bg-slate-50 rounded-lg p-3 border border-slate-100"
                    >
                      <p className="text-xs uppercase font-bold text-muted-foreground mb-2">Serial Numbers ({product.serialNumbers.length})</p>
                      {product.serialNumbers.length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">No serial numbers available.</p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {product.serialNumbers.map((sn, idx) => (
                            <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono shadow-sm border bg-white text-primary border-slate-200">
                              {sn}
                            </span>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </div>
              );
            })
          )}
        </div>
        
        {/* Mobile Pagination Controls */}
        {totalCount > pageSize && (
          <div className="flex md:hidden items-center justify-between py-4 px-4 bg-white border-t border-slate-100">
            <p className="text-xs text-muted-foreground">
              {Math.min(page * pageSize, totalCount)} / {totalCount}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="rounded-lg h-8" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Prev</Button>
              <Button variant="outline" size="sm" className="rounded-lg h-8" onClick={() => setPage(p => p + 1)} disabled={page * pageSize >= totalCount}>Next</Button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Serial Numbers preview rows */}
      {filteredProducts.some((p) => p.trackingType === "SN" && p.serialNumbers.length > 0) && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <p className="text-sm font-semibold mb-3 text-primary">Serial Number Registry</p>
          <div className="space-y-3">
            {filteredProducts
              .filter((p) => p.trackingType === "SN" && p.serialNumbers.length > 0)
              .slice(0, 5)
              .map((p) => (
                <div key={p.id} className="flex items-start gap-3">
                  <span className="text-xs font-medium text-muted-foreground w-32 shrink-0 pt-1 truncate">{p.name}</span>
                  <div className="flex flex-wrap gap-1.5 flex-1">
                    {p.serialNumbers.slice(0, 8).map((sn) => (
                      <span key={sn} className="inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-mono bg-background text-primary border border-primary-border">
                        {sn}
                      </span>
                    ))}
                    {p.serialNumbers.length > 8 && (
                      <span className="text-xs text-muted-foreground self-center">+{p.serialNumbers.length - 8} more</span>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editProduct && (
        <EditProductModal
          product={editProduct}
          onClose={() => setEditProduct(null)}
          onSuccess={() => { setEditProduct(null); refetch(); }}
          onDelete={() => {
            const p = editProduct;
            requestConfirm(
              "Delete Product",
              `Are you sure you want to delete "${p.name}"? This action is permanent and irreversible.`,
              "Delete Product",
              async () => {
                const opId = crud.startOperation("delete", `Deleting "${p.name}"…`);
                const { error } = await supabase.from('products').delete().eq('id', p.id);
                if (error) {
                  crud.failOperation(opId, `Failed to delete "${p.name}": ${error.message}`);
                  return;
                }
                setEditProduct(null);
                crud.completeOperation(opId, `"${p.name}" deleted`);
                refetch();
              }
            );
          }}
        />
      )}
      
      {/* Add New Product Modal */}
      {isAddOpen && (
        <AddNewProductModal onClose={() => setIsAddOpen(false)} onSuccess={() => { setIsAddOpen(false); refetch(); }} />
      )}

      {/* Import Products Modal */}
      {isImportOpen && (
        <ImportProductsModal onClose={() => setIsImportOpen(false)} onSuccess={() => { setIsImportOpen(false); refetch(); }} />
      )}
      {/* Universal Action Confirm */}
      <Dialog open={!!confirmConfig?.isOpen} onOpenChange={(open) => !open && setConfirmConfig(null)}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>{confirmConfig?.title}</DialogTitle>
            <DialogDescription>{confirmConfig?.desc}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setConfirmConfig(null)}>Cancel</Button>
            <Button className="rounded-xl text-white bg-primary" onClick={() => {
              if (confirmConfig) {
                confirmConfig.onConfirm();
                setConfirmConfig(null);
              }
            }}>
              {confirmConfig?.action}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
