import React, { useState } from "react";
import {
  Search, Plus, Package2, AlertTriangle, Pencil, X, ImageOff, Clock, ChevronDown, ChevronUp,
  FileSpreadsheet, Download, AlertCircle, CheckCircle2, Trash2, FileText,
} from "lucide-react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "./ui/table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "./ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "./ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Label } from "./ui/label";
import { useAuth } from "./auth-context";
import { useQuickActions, ConfirmDialog } from "./global-actions";
import { useCrudProgress } from "./crud-progress";
import { Product } from "../../lib/types";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Skeleton } from "./ui/skeleton";
import { Checkbox } from "./ui/checkbox";
import { motion } from "motion/react";
import { useProducts } from "../../lib/hooks/useProducts";
import { supabase } from "../../lib/supabase";
import { applyStockChange, escapeLike } from "../../lib/stock";

// ── Add New Product Modal ───────────────────────────────────────────
function AddNewProductModal({ onClose, onSuccess }: { onClose: () => void, onSuccess: () => void }) {
  const { addAuditLog, currentUser, categories, suppliers } = useAuth();
  const crud = useCrudProgress();
  const [form, setForm] = useState({ name: "", pn: "", category: "", supplierName: "" });
  const [addSnInput, setAddSnInput] = useState("");
  const [addSnList, setAddSnList] = useState<string[]>([]);
  const [addQty, setAddQty] = useState("");
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [isCustomSupplier, setIsCustomSupplier] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const isDirty = form.name || form.pn || form.category || form.supplierName || addSnList.length > 0 || addSnInput || addQty;

  const handleCloseAttempt = () => {
    if (isDirty) setShowExitConfirm(true);
    else onClose();
  };
  const isQtyMode = addQty.trim() !== "";
  const isSnMode = addSnList.length > 0 || addSnInput.trim() !== "";

  const handleAddSn = () => {
    const sn = addSnInput.trim();
    if (!sn) return;
    if (addSnList.includes(sn)) { toast.error(`SN "${sn}" already staged`); return; }
    setAddSnList([...addSnList, sn]);
    setAddSnInput("");
  };

  const handleSave = async () => {
    if (!form.name || !form.pn || !form.category) {
      toast.error("Please fill in all required product details"); return;
    }
    const trackingType = isSnMode ? "SN" : "QTY";

    if (trackingType === "SN" && addSnList.length === 0) {
      toast.error("Add at least one serial number, or clear the SN input to use Quantity tracking."); return;
    }
    if (trackingType === "QTY" && (!addQty || parseInt(addQty) <= 0)) {
      toast.error("Enter a valid quantity"); return;
    }
    const { data: existing } = await supabase.from('products').select('id').ilike('part_number', escapeLike(form.pn.trim())).limit(1).maybeSingle();
    if (existing) {
      toast.error("Part number already exists in inventory"); return;
    }

    const qty = trackingType === "SN" ? addSnList.length : parseInt(addQty);
    const opId = crud.startOperation("create", `Creating "${form.name.trim()}"…`);
    
    supabase.from('products').insert({
      part_number: form.pn.trim().toUpperCase(),
      name: form.name.trim(),
      category: form.category,
      tracking_type: trackingType,
      quantity: qty,
      serial_numbers: trackingType === "SN" ? [...addSnList] : [],
      supplier_name: form.supplierName || null
    }).then(({ error }) => {
      if (error) {
        crud.failOperation(opId, "Failed to create product");
        return;
      }
      addAuditLog({ userName: currentUser?.name || "Unknown", userEmail: currentUser?.email || "", action: "Created", itemName: form.name.trim(), changeDetail: trackingType === "SN" ? `+${addSnList.length} SNs` : `+${qty} QTY` }).catch((err) => console.error(err));
      crud.completeOperation(opId, `"${form.name.trim()}" created`);
      onSuccess();
      onClose();
    });
  };

  return (
    <Dialog open onOpenChange={handleCloseAttempt}>
      <DialogContent 
        className="max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto"
        onPointerDownOutside={(e) => { if (isDirty) e.preventDefault(); }}
        onEscapeKeyDown={(e) => { if (isDirty) e.preventDefault(); }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-primary">
              <Plus className="w-4 h-4 text-white" />
            </div>
            Create New Product
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Part Number *</Label>
            <Input placeholder="e.g. PN-12345" value={form.pn} onChange={(e) => setForm({ ...form, pn: e.target.value.toUpperCase() })} className="rounded-xl font-mono uppercase" />
          </div>
          <div className="space-y-1.5">
            <Label>Product Name *</Label>
            <Input placeholder="Enter product name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <Label>Category *</Label>
              <button 
                type="button" 
                onClick={() => { setIsCustomCategory(!isCustomCategory); setForm({...form, category: ""}); }} 
                className="text-xs font-semibold text-primary hover:underline"
              >
                {isCustomCategory ? "Pick Existing" : "+ New Category"}
              </button>
            </div>
            {isCustomCategory ? (
              <Input placeholder="Type new category..." value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl" autoFocus />
            ) : (
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select a category" /></SelectTrigger>
                <SelectContent>{categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <Label>Supplier</Label>
              <button 
                type="button" 
                onClick={() => { setIsCustomSupplier(!isCustomSupplier); setForm({...form, supplierName: ""}); }} 
                className="text-xs font-semibold text-primary hover:underline"
              >
                {isCustomSupplier ? "Pick Existing" : "+ New Supplier"}
              </button>
            </div>
            {isCustomSupplier ? (
              <Input placeholder="Type new supplier name..." value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} className="rounded-xl" autoFocus />
            ) : (
              <Select value={form.supplierName} onValueChange={(v) => setForm({ ...form, supplierName: v })}>
                <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select supplier (optional)" /></SelectTrigger>
                <SelectContent>{suppliers.map((s) => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </div>
          <div className="pt-2 border-t border-slate-100">
            <p className="text-sm font-medium mb-3 text-slate-800">Initial Stock Level (Choose SN or Quantity)</p>
            <div className="space-y-4">
              {!isQtyMode && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Track by Serial Number</Label>
                  <div className="flex gap-2">
                    <Input placeholder="Enter SN..." value={addSnInput} onChange={(e) => setAddSnInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddSn(); } }} className="rounded-xl font-mono flex-1" />
                    <Button type="button" variant="outline" className="rounded-xl shrink-0" onClick={handleAddSn}><Plus className="w-4 h-4" /></Button>
                  </div>
                  {addSnList.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {addSnList.map((sn) => (
                        <span key={sn} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono bg-success-soft text-success border border-success-border">
                          {sn}<button onClick={() => setAddSnList(addSnList.filter((s) => s !== sn))}><X className="w-3 h-3 ml-0.5 hover:text-red-500" /></button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {!isSnMode && !isQtyMode && (
                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-slate-200"></div>
                  <span className="flex-shrink-0 mx-4 text-muted-foreground text-xs uppercase font-medium">Or</span>
                  <div className="flex-grow border-t border-slate-200"></div>
                </div>
              )}

              {!isSnMode && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Track by Quantity</Label>
                  <Input type="number" min="1" placeholder="Enter starting quantity..." value={addQty} onChange={(e) => setAddQty(e.target.value)} className="rounded-xl" />
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={onClose}>Cancel</Button>
          <Button className="rounded-xl text-white bg-primary" onClick={handleSave}>
            <Plus className="w-4 h-4 mr-1.5" />Create Product
          </Button>
        </DialogFooter>
      </DialogContent>

      <ConfirmDialog
        open={showExitConfirm}
        onClose={() => setShowExitConfirm(false)}
        onConfirm={onClose}
        title="Discard Changes?"
        description="You have unsaved product details. Are you sure you want to exit? Your progress will be lost."
        confirmLabel="Discard & Exit"
        confirmStyle={{ background: "var(--danger)" }}
        icon={<AlertTriangle className="w-5 h-5 text-red-500" />}
      />
    </Dialog>
  );
}

// ── Edit Product Modal ──────────────────────────────────────────────
function EditProductModal({ product, onClose, onDelete, onSuccess }: { product: Product, onClose: () => void, onDelete: () => void, onSuccess: () => void }) {
  const { addAuditLog, currentUser, auditLogs } = useAuth();
  const crud = useCrudProgress();
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description || "");
  const [imageUrl, setImageUrl] = useState(product.imageUrl || "");
  const [category, setCategory] = useState(product.category);
  const [supplierName, setSupplierName] = useState(product.supplierName);
  const [imgError, setImgError] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const productLogs = auditLogs
    .filter((l) => l.itemName.toLowerCase() === product.name.toLowerCase())
    .slice(0, 20);

  const actionColors: Record<string, { bg: string; text: string }> = {
    "Stock-In":  { bg: "var(--success-soft)", text: "var(--success)" },
    "Stock-Out": { bg: "var(--warning-soft)", text: "var(--warning)" },
    "Frozen":    { bg: "var(--info-soft)", text: "var(--info)" },
    "Released":  { bg: "var(--success-soft)", text: "var(--success)" },
    "Cancelled": { bg: "var(--surface-subtle)", text: "var(--muted-foreground)" },
    "Created":   { bg: "var(--purple-soft)", text: "var(--purple)" },
    "Updated":   { bg: "var(--info-soft)", text: "var(--info)" },
    "Deleted":   { bg: "var(--danger-soft)", text: "var(--danger-strong)" },
    "Adjustment":{ bg: "var(--background)", text: "var(--primary)" },
  };

  const handleSave = () => {
    if (!name.trim()) { toast.error("Product name is required"); return; }
    if (!category.trim()) { toast.error("Category is required"); return; }
    
    const opId = crud.startOperation("update", `Updating "${name.trim()}"…`);
    
    supabase.from('products').update({
      name: name.trim(),
      description: description.trim() || undefined,
      image_url: imageUrl.trim() || undefined,
      category: category.trim(),
      supplier_name: supplierName.trim(),
    }).eq('id', product.id).then(({ error }) => {
      if (error) {
        crud.failOperation(opId, "Failed to update product");
        return;
      }
      addAuditLog({
        userName: currentUser?.name || "Unknown",
        userEmail: currentUser?.email || "",
        action: "Updated",
        itemName: name.trim(),
        changeDetail: "Product details updated",
      }).catch((err) => console.error(err));
      crud.completeOperation(opId, `"${name.trim()}" updated`);
      onSuccess();
      onClose();
    });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary-soft">
              <Pencil className="w-4 h-4 text-primary" />
            </div>
            Edit Product
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Image preview + URL */}
          <div className="space-y-2">
            <Label>Product Image <span className="text-muted-foreground font-normal">(URL, optional)</span></Label>
            <div className="flex gap-3 items-start">
              <div className="w-20 h-20 rounded-xl border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center bg-slate-50">
                {imageUrl && !imgError ? (
                  <img
                    src={imageUrl}
                    alt={name}
                    className="w-full h-full object-cover"
                    onError={() => setImgError(true)}
                  />
                ) : (
                  <ImageOff className="w-7 h-7 text-slate-300" />
                )}
              </div>
              <Input
                placeholder="https://example.com/image.jpg"
                value={imageUrl}
                onChange={(e) => { setImageUrl(e.target.value); setImgError(false); }}
                className="rounded-xl flex-1"
              />
            </div>
          </div>

          {/* Part number (read-only) */}
          <div className="space-y-1.5">
            <Label>Part Number <span className="text-muted-foreground font-normal">(read-only)</span></Label>
            <div className="px-3 py-2 rounded-xl border border-slate-100 bg-slate-50 font-mono text-sm text-muted-foreground">
              {product.partNumber}
            </div>
          </div>

          {/* Name */}
          <div className="space-y-1.5">
            <Label htmlFor="edit-name">Product Name *</Label>
            <Input
              id="edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl"
              placeholder="Enter product name"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="edit-desc">Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <textarea
              id="edit-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description of this product..."
              rows={2}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Category */}
          <div className="space-y-1.5">
            <Label htmlFor="edit-cat">Category *</Label>
            <Input
              id="edit-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl"
              placeholder="Enter category"
            />
          </div>

          {/* Supplier */}
          <div className="space-y-1.5">
            <Label htmlFor="edit-sup">Supplier</Label>
            <Input
              id="edit-sup"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              className="rounded-xl"
              placeholder="Enter supplier name"
            />
          </div>

          {/* Tracking info (read-only) */}
          <div className="space-y-2">
            <div className="rounded-xl p-3 border border-slate-100 bg-slate-50/60 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Tracking Type</p>
                <p className="text-sm font-medium text-slate-700">
                  {product.trackingType === "SN" ? "Serial Number" : "Quantity"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Current Stock</p>
                <p className="text-sm font-semibold text-primary">
                  {product.trackingType === "SN" ? `${product.serialNumbers.length} SNs` : `${product.quantity} units`}
                </p>
              </div>
            </div>
            {product.trackingType === "SN" && product.serialNumbers.length > 0 && (
              <div className="rounded-xl p-3 border border-slate-100 bg-slate-50/60">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Available Serial Numbers</p>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                  {product.serialNumbers.map((sn, idx) => (
                    <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono bg-white border border-slate-200 text-primary shadow-sm">
                      {sn}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Product Log toggle */}
          <div className="rounded-xl border border-slate-100 overflow-hidden">
            <button
              onClick={() => setShowLog(!showLog)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50 transition-colors text-left"
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium text-slate-700">Product Activity Log</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-muted-foreground">{productLogs.length}</span>
              </div>
              {showLog ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
            </button>

            {showLog && (
              <div className="border-t border-slate-100 max-h-48 overflow-y-auto">
                {productLogs.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No activity recorded yet</p>
                ) : (
                  productLogs.map((log) => {
                    const cfg = actionColors[log.action] || { bg: "var(--surface-subtle)", text: "var(--muted-foreground)" };
                    const date = new Date(log.timestamp);
                    return (
                      <div key={log.id} className="flex items-start gap-3 px-4 py-2.5 border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold shrink-0 mt-0.5"
                          style={{ background: cfg.bg, color: cfg.text }}
                        >
                          {log.action}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-mono text-slate-600 break-all">{log.changeDetail}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {log.userName} · {date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="flex flex-col sm:flex-row justify-between gap-3">
          <div className="flex gap-2 w-full sm:w-auto order-2 sm:order-1">
            <Button
              variant="destructive"
              className="rounded-xl px-4"
              onClick={onDelete}
            >
              <Trash2 className="w-4 h-4 mr-1.5" />Delete
            </Button>
          </div>
          <div className="flex gap-2 w-full sm:w-auto order-1 sm:order-2 justify-end">
            <Button variant="outline" className="rounded-xl" onClick={onClose}>Cancel</Button>
            <Button
              className="rounded-xl text-white"
              style={{ background: "var(--primary)" }}
              onClick={handleSave}
            >
              <Pencil className="w-4 h-4 mr-1.5" />Save Changes
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Import Products Modal ──────────────────────────────────────────
function ImportProductsModal({ onClose, onSuccess }: { onClose: () => void, onSuccess: () => void }) {
  const { addAuditLog, currentUser, categories, suppliers } = useAuth();
  const [importData, setImportData] = useState<any[]>([]);
  const [validationResults, setValidationResults] = useState<{valid: boolean; reason?: string}[]>([]);
  const crud = useCrudProgress();
  const [isProcessing, setIsProcessing] = useState(false);

  const downloadTemplate = () => {
    const templateData = [
      ["Part Number", "Product Name", "Category", "Supplier", "Tracking Type", "Stock (QTY or SNs)"],
      ["PN-QTY-001", "Example QTY Product", categories[0] || "General", suppliers[0]?.name || "N/A", "QTY", "10"],
      ["PN-SN-001", "Example SN Product", categories[0] || "General", suppliers[0]?.name || "N/A", "SN", "SN1001; SN1002; SN1003"],
    ];
    const ws = XLSX.utils.aoa_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, "Inventory_Import_Template.xlsx");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const bstr = event.target?.result;
      const wb = XLSX.read(bstr, { type: "binary" });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws);
      validateData(data);
    };
    reader.readAsBinaryString(file);
  };

  const validateData = (data: any[]) => {
    const results = data.map((row: any) => {
      const pn = String(row["Part Number"] || "").trim();
      const name = String(row["Product Name"] || "").trim();
      const cat = String(row["Category"] || "").trim();
      const sup = String(row["Supplier"] || "").trim();
      const type = String(row["Tracking Type"] || "").trim().toUpperCase();

      if (!pn || !name || !cat || !type) return { valid: false, reason: "Missing required fields" };
      if (type !== "SN" && type !== "QTY") return { valid: false, reason: "Invalid Tracking Type (use SN or QTY)" };

      if (!categories.includes(cat)) return { valid: false, reason: `Category "${cat}" not found` };
      if (sup && sup !== "N/A" && !suppliers.some(s => s.name === sup)) return { valid: false, reason: `Supplier "${sup}" not found` };

      return { valid: true };
    });

    setImportData(data);
    setValidationResults(results);
  };

  const handleImport = async () => {
    const validRows = importData.filter((_, i) => validationResults[i]?.valid);
    const opId = crud.startOperation("create", `Importing ${validRows.length} items…`);
    let successCount = 0;
    const failures: string[] = [];

    for (let i = 0; i < importData.length; i++) {
      if (!validationResults[i].valid) continue;
      const row = importData[i];
      const pn = String(row["Part Number"]).trim().toUpperCase();
      const name = String(row["Product Name"]).trim();
      const cat = String(row["Category"]).trim();
      const sup = String(row["Supplier"]).trim();
      const type = String(row["Tracking Type"]).trim().toUpperCase() as "SN" | "QTY";
      const stock = String(row["Stock (QTY or SNs)"]).trim();

      try {
        const { data: existing, error: lookupError } = await supabase.from('products').select('*').ilike('part_number', escapeLike(pn)).limit(1).maybeSingle();
        if (lookupError) throw new Error(lookupError.message);

        if (existing) {
          if (type === "SN") {
            const newSns = stock.split(/[;,]+/).map(s => s.trim()).filter(Boolean);
            await applyStockChange(existing.id, { addSerials: newSns });
            await addAuditLog({
              userName: currentUser?.name || "System",
              userEmail: currentUser?.email || "",
              action: "Stock-In",
              itemName: existing.name,
              changeDetail: `Bulk Import: +${newSns.length} SNs`
            });
          } else {
            const qty = parseInt(stock) || 0;
            await applyStockChange(existing.id, { quantityDelta: qty });
            await addAuditLog({
              userName: currentUser?.name || "System",
              userEmail: currentUser?.email || "",
              action: "Stock-In",
              itemName: existing.name,
              changeDetail: `Bulk Import: +${qty} units`
            });
          }
        } else {
          const sns = type === "SN" ? stock.split(/[;,]+/).map(s => s.trim()).filter(Boolean) : [];
          const qty = type === "SN" ? sns.length : (parseInt(stock) || 0);
          const { error: insertError } = await supabase.from('products').insert({
            part_number: pn,
            name,
            category: cat,
            supplier_name: sup || "N/A",
            tracking_type: type,
            quantity: qty,
            serial_numbers: sns
          });
          if (insertError) throw new Error(insertError.message);
          await addAuditLog({
            userName: currentUser?.name || "System",
            userEmail: currentUser?.email || "",
            action: "Created",
            itemName: name,
            changeDetail: `Bulk Import (${type})`
          });
        }
      } catch (err: any) {
        failures.push(`${pn}: ${err?.message || "failed"}`);
        continue;
      }
      successCount++;
    }

    if (failures.length > 0) {
      crud.failOperation(opId, `Imported ${successCount} items, ${failures.length} failed: ${failures.slice(0, 3).join("; ")}${failures.length > 3 ? "…" : ""}`);
    } else {
      crud.completeOperation(opId, `Imported ${successCount} items`);
    }
    setIsProcessing(false);
    onSuccess();
    onClose();
  };

  const validRows = importData.filter((_, i) => validationResults[i]?.valid);
  const errorCount = importData.length - validRows.length;
  const canConfirm = validRows.length > 0 && !isProcessing;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl rounded-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-primary">
              <FileSpreadsheet className="w-4 h-4 text-white" />
            </div>
            Bulk Import Products
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-4 space-y-6">
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex items-center justify-between">
            <div>
              <p className="font-semibold text-slate-900">1. Download Template</p>
              <p className="text-xs text-muted-foreground">Use this format to ensure successful import.</p>
            </div>
            <Button onClick={downloadTemplate} variant="outline" className="rounded-xl gap-2 bg-white">
              <Download className="w-4 h-4" />Download .xlsx
            </Button>
          </div>

          <div className="space-y-3">
            <p className="font-semibold text-slate-900">2. Upload File</p>
            <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center hover:border-primary transition-colors relative">
              <input 
                type="file" 
                accept=".xlsx,.csv" 
                onChange={handleFileUpload} 
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
              <FileSpreadsheet className="w-10 h-10 mx-auto mb-2 text-slate-300" />
              <p className="text-sm text-muted-foreground">Click or drag your CSV/Excel file here</p>
            </div>
          </div>

          {importData.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-900">3. Preview & Validation</p>
                <div className="flex items-center gap-2">
                  {errorCount > 0 && (
                    <span className="text-xs font-bold px-2 py-1 rounded-full bg-amber-100 text-amber-700">
                      {errorCount} errors will be skipped
                    </span>
                  )}
                  <span className={`text-xs font-bold px-2 py-1 rounded-full ${errorCount > 0 ? 'bg-amber-50 text-amber-600' : 'bg-green-100 text-green-600'}`}>
                    {validRows.length} rows ready
                  </span>
                </div>
              </div>
              <div className="border rounded-xl overflow-hidden overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Part Number</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {importData.map((row, idx) => (
                      <TableRow key={idx} className={validationResults[idx]?.valid ? "" : "bg-red-50"}>
                        <TableCell className="text-xs text-muted-foreground">{idx + 1}</TableCell>
                        <TableCell className="font-mono text-xs">{row["Part Number"]}</TableCell>
                        <TableCell className="text-xs font-medium">{row["Product Name"]}</TableCell>
                        <TableCell>
                          {validationResults[idx]?.valid ? (
                            <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
                              <CheckCircle2 className="w-3 h-3" /> Ready
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-xs text-red-600 font-medium" title={validationResults[idx]?.reason}>
                              <AlertCircle className="w-3 h-3" /> {validationResults[idx]?.reason}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="pt-4 border-t flex items-center justify-between">
          <div className="text-xs text-muted-foreground">
            {errorCount > 0 && `Note: ${errorCount} rows with errors will be ignored.`}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={isProcessing}>Cancel</Button>
            <Button 
              onClick={handleImport}
              disabled={!canConfirm}
              className="rounded-xl text-white min-w-[140px]"
              style={{ background: canConfirm ? "var(--primary)" : "var(--border-subtle)" }}
            >
              {isProcessing ? "Processing..." : `Import ${validRows.length} Items`}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Inventory Component ───────────────────────────────────────
export function Inventory() {
  const { currentUser, getUserPermissions } = useAuth();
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

  const [searchQuery, setSearchQuery] = useState("");
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const { products: filteredProducts, totalCount, isLoading, refetch } = useProducts({
    page,
    pageSize,
    searchQuery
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
      <div className="sticky top-0 z-20 bg-background -mx-4 px-4 sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8 pt-20 lg:pt-8 pb-4 -mt-4 sm:-mt-5 lg:-mt-8 mb-4 border-b border-slate-200/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 style={{ color: "var(--primary)" }}>Inventory</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {totalCount} part{totalCount !== 1 ? "s" : ""} · {totalStock.toLocaleString()} total units
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="rounded-xl gap-2 border-slate-200 text-slate-600">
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
              className="rounded-xl gap-2 border-slate-200"
            >
              <Download className="w-4 h-4" />Import
            </Button>
          )}
          {canAdd && (
            <Button
              onClick={() => setIsAddOpen(true)}
              className="rounded-xl gap-2 text-white"
              style={{ background: "var(--primary)" }}
            >
              <Plus className="w-4 h-4" />Add New Product
            </Button>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-lg">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, part number, S/N or category…"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setPage(1); // Reset page on search
          }}
          className="pl-10 rounded-xl bg-white border-slate-200 h-10"
        />
      </div>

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
                  <p>{searchQuery ? `No results for "${searchQuery}"` : "No products found — add your first product"}</p>
                  {canAdd && !searchQuery && (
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
                          <p className="font-medium text-slate-900 truncate max-w-36">{product.name}</p>
                          {product.description && (
                            <p className="text-xs text-muted-foreground truncate max-w-36">{product.description}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="font-mono text-sm text-slate-700">{product.partNumber}</p>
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
                        {product.trackingType === "SN" ? "Serial No." : "Qty"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      {product.trackingType === "SN" ? (
                        <button
                          onClick={() => setExpandedRowId(expandedRowId === product.id ? null : product.id)}
                          className="inline-flex items-center justify-end w-full gap-1.5 font-semibold cursor-pointer hover:opacity-80 transition-opacity"
                          style={{ color: isOutOfStock ? "var(--danger)" : "var(--primary)" }}
                        >
                          {product.serialNumbers.length} SN
                          {expandedRowId === product.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      ) : (
                        <span className="font-semibold" style={{ color: isOutOfStock ? "var(--danger)" : "var(--primary)" }}>
                          {product.quantity}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {isOutOfStock ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-danger-soft text-danger-strong">
                          <AlertTriangle className="w-3 h-3" />Out of Stock
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-success-soft text-success">
                          In Stock
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <button
                        onClick={() => setEditProduct(product)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border hover:shadow-sm"
                        style={{ background: "var(--background)", color: "var(--primary)", borderColor: "var(--primary-border)" }}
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
              <p className="text-sm">{searchQuery ? `No results for "${searchQuery}"` : "No products found"}</p>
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
                              style={{ color: isOutOfStock ? "var(--danger)" : "var(--primary)" }}
                            >
                              {product.serialNumbers.length} SN
                              {expandedRowId === product.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          ) : (
                            <span className="text-xs font-bold" style={{ color: isOutOfStock ? "var(--danger)" : "var(--primary)" }}>
                              {product.quantity}
                            </span>
                          )}
                          {isOutOfStock ? (
                            <span className="w-2 h-2 rounded-full bg-red-500"></span>
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-green-500"></span>
                          )}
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
