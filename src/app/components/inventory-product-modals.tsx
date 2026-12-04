import { useState } from "react";
import { Plus, AlertTriangle, Pencil, X, ImageOff, Clock, ChevronDown, ChevronUp, Trash2 } from "./icons";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Label } from "./ui/label";
import { useAuth } from "./auth-context";
import { ConfirmDialog } from "./global-actions";
import { useCrudProgress } from "./crud-progress";
import { Product } from "../../lib/types";
import { toast } from "sonner";
import { supabase } from "../../lib/supabase";
import { escapeLike } from "../../lib/stock";
import { SerialList } from "./serial-list";

// ── Add New Product Modal ───────────────────────────────────────────
export function AddNewProductModal({ onClose, onSuccess }: { onClose: () => void, onSuccess: () => void }) {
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
            <Label htmlFor="new-pn">Part Number *</Label>
            <Input id="new-pn" placeholder="e.g. PN-12345" value={form.pn} onChange={(e) => setForm({ ...form, pn: e.target.value.toUpperCase() })} className="rounded-xl font-mono uppercase" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-name">Product Name *</Label>
            <Input id="new-name" placeholder="Enter product name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <Label htmlFor="new-cat">Category *</Label>
              <button 
                type="button" 
                onClick={() => { setIsCustomCategory(!isCustomCategory); setForm({...form, category: ""}); }} 
                className="text-xs font-semibold text-primary hover:underline"
              >
                {isCustomCategory ? "Pick Existing" : "+ New Category"}
              </button>
            </div>
            {isCustomCategory ? (
              <Input id="new-cat" placeholder="Type new category..." value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl" autoFocus />
            ) : (
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger id="new-cat" className="rounded-xl"><SelectValue placeholder="Select a category" /></SelectTrigger>
                <SelectContent>{categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <Label htmlFor="new-sup">Supplier</Label>
              <button 
                type="button" 
                onClick={() => { setIsCustomSupplier(!isCustomSupplier); setForm({...form, supplierName: ""}); }} 
                className="text-xs font-semibold text-primary hover:underline"
              >
                {isCustomSupplier ? "Pick Existing" : "+ New Supplier"}
              </button>
            </div>
            {isCustomSupplier ? (
              <Input id="new-sup" placeholder="Type new supplier name..." value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} className="rounded-xl" autoFocus />
            ) : (
              <Select value={form.supplierName} onValueChange={(v) => setForm({ ...form, supplierName: v })}>
                <SelectTrigger id="new-sup" className="rounded-xl"><SelectValue placeholder="Select supplier (optional)" /></SelectTrigger>
                <SelectContent>{suppliers.map((s) => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </div>
          <div className="pt-2 border-t border-slate-100">
            <p className="text-sm font-medium mb-3 text-slate-800">Initial Stock Level (Choose SN or Quantity)</p>
            <div className="space-y-4">
              {!isQtyMode && (
                <div className="space-y-2">
                  <Label htmlFor="new-sn" className="text-xs text-muted-foreground uppercase tracking-wider">Track by Serial Number</Label>
                  <div className="flex gap-2">
                    <Input id="new-sn" placeholder="Enter SN..." value={addSnInput} onChange={(e) => setAddSnInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddSn(); } }} className="rounded-xl font-mono flex-1" />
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
                  <Label htmlFor="new-qty" className="text-xs text-muted-foreground uppercase tracking-wider">Track by Quantity</Label>
                  <Input id="new-qty" type="number" min="1" placeholder="Enter starting quantity..." value={addQty} onChange={(e) => setAddQty(e.target.value)} className="rounded-xl" />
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
export function EditProductModal({ product, onClose, onDelete, onSuccess }: { product: Product, onClose: () => void, onDelete: () => void, onSuccess: () => void }) {
  const { addAuditLog, currentUser, auditLogs } = useAuth();
  const crud = useCrudProgress();
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description || "");
  const [showSerials, setShowSerials] = useState(false);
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
            <Label htmlFor="edit-img">Product Image <span className="text-muted-foreground font-normal">(URL, optional)</span></Label>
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
                id="edit-img"
                placeholder="https://example.com/image.jpg"
                value={imageUrl}
                onChange={(e) => { setImageUrl(e.target.value); setImgError(false); }}
                className="rounded-xl flex-1"
              />
            </div>
          </div>

          {/* Part number (read-only) */}
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Part Number <span className="text-muted-foreground font-normal">(read-only)</span></p>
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
              <div className="rounded-xl border border-slate-100 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowSerials(!showSerials)}
                  aria-expanded={showSerials}
                  aria-controls="edit-product-serials"
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm font-semibold text-foreground transition-colors hover:bg-slate-50"
                >
                  Available serial numbers ({product.serialNumbers.length})
                  {showSerials
                    ? <ChevronUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    : <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
                </button>
                {showSerials && (
                  <div id="edit-product-serials" className="max-h-44 overflow-y-auto border-t border-slate-100 px-4 pb-2">
                    <SerialList serials={product.serialNumbers} columns="grid-cols-1 min-[420px]:grid-cols-2" />
                  </div>
                )}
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
