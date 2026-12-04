import React, { createContext, useContext, useState, useEffect } from "react";
import {
  Plus, ArrowUpFromLine, Snowflake, List, ChevronUp, ChevronDown,
  Package, AlertTriangle, X, Check, ArrowDownToLine, Trash2, ScanLine,
} from "./icons";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "./ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "./ui/select";
import { useAuth } from "./auth-context";
import { useCrudProgress } from "./crud-progress";
import { toast } from "sonner";
import { Product, FrozenStock } from "../../lib/types";
import { supabase } from "../../lib/supabase";
import { applyStockChange, escapeLike } from "../../lib/stock";
import { ProductPicker } from "./product-picker";

interface QuickActionsContextType {
  openAddStock: (product?: Product) => void;
  openOutStock: (product?: Product) => void;
  openFreezeStock: (product?: Product) => void;
  openFreezeList: () => void;
  canAdd: boolean;
  canOut: boolean;
  canFreeze: boolean;
  frozenCount: number;
}

const QuickActionsContext = createContext<QuickActionsContextType | null>(null);

export function useQuickActions() {
  return useContext(QuickActionsContext);
}

// ─── Shared Product Card ─────────────────────────────────────────
function ProductCard({ product }: { product: Product }) {
  return (
    <div className="rounded-xl p-3 border bg-background border-primary-border">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-sm text-primary">{product.name}</p>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">{product.partNumber}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{product.category} · {product.supplierName}</p>
        </div>
        <div className="text-right shrink-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold"
            style={{ background: product.trackingType === "SN" ? "var(--background)" : "var(--success-soft)", color: product.trackingType === "SN" ? "var(--primary)" : "var(--success)" }}>
            {product.trackingType === "SN" ? "Serial No." : "Qty"}
          </span>
          <p className="text-xs text-muted-foreground mt-1">
            {product.trackingType === "SN"
              ? `${product.serialNumbers.length} SN${product.serialNumbers.length !== 1 ? "s" : ""} available`
              : `${product.quantity} units`}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Confirmation Dialog ─────────────────────────────────────────
interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  confirmStyle?: React.CSSProperties;
  icon?: React.ReactNode;
}
export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = "Confirm", confirmStyle, icon }: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{icon}{title}</DialogTitle>
          <DialogDescription asChild><div className="text-sm text-slate-600">{description}</div></DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={onClose}>Cancel</Button>
          <Button className="rounded-xl text-white" style={confirmStyle || { background: "var(--primary)" }} onClick={() => { onConfirm(); onClose(); }}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Provider ────────────────────────────────────────────────────
export function GlobalActionsProvider({ children }: { children: React.ReactNode }) {
  const {
    suppliers, customers, categories,
    addAuditLog, addSupplier, addCustomer, addOutgoingSale,
    addFrozenStock, releaseFrozenStock, frozenStocks,
    currentUser, addCategory, getUserPermissions,
  } = useAuth();
  const crud = useCrudProgress();

  const perms = currentUser ? getUserPermissions(currentUser.id) : null;
  const isSuperAdmin = currentUser?.role === "superadmin";
  const canAdd = isSuperAdmin || (perms?.showQuickAddStock ?? false);
  const canOut = isSuperAdmin || (perms?.showQuickOutStock ?? false);
  const canFreeze = isSuperAdmin || (perms?.canFreezeStock ?? false);

  // ── Add Stock ──
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addPn, setAddPn] = useState("");
  const [addFoundProduct, setAddFoundProduct] = useState<Product | null>(null);
  const [addSnInput, setAddSnInput] = useState("");
  const [addSnList, setAddSnList] = useState<string[]>([]);
  const [addQty, setAddQty] = useState("");
  const [addNote, setAddNote] = useState("");
  const [confirmAddOpen, setConfirmAddOpen] = useState(false);

  // ── Out Stock ──
  const [isOutOpen, setIsOutOpen] = useState(false);
  const [outPn, setOutPn] = useState("");
  const [outFoundProduct, setOutFoundProduct] = useState<Product | null>(null);
  const [outSelectedSns, setOutSelectedSns] = useState<string[]>([]);
  const [outSnInput, setOutSnInput] = useState("");
  const [outQty, setOutQty] = useState("");
  const [outCustomerId, setOutCustomerId] = useState("");
  const [outNote, setOutNote] = useState("");
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [addCustomerSource, setAddCustomerSource] = useState<"out" | "freeze" | "release" | null>(null);
  const [newCustomer, setNewCustomer] = useState({ name: "", email: "", phone: "", address: "", country: "" });
  const [confirmOutOpen, setConfirmOutOpen] = useState(false);

  // ── Freeze Stock ──
  const [isFreezeOpen, setIsFreezeOpen] = useState(false);
  const [freezePn, setFreezePn] = useState("");
  const [freezeFoundProduct, setFreezeFoundProduct] = useState<Product | null>(null);
  const [freezeSelectedSns, setFreezeSelectedSns] = useState<string[]>([]);
  const [freezeSnInput, setFreezeSnInput] = useState("");
  const [freezeQty, setFreezeQty] = useState("");
  const [freezeCustomerId, setFreezeCustomerId] = useState("");
  const [freezeNote, setFreezeNote] = useState("");
  const [confirmFreezeOpen, setConfirmFreezeOpen] = useState(false);

  // ── Freeze List ──
  const [isFreezeListOpen, setIsFreezeListOpen] = useState(false);
  const [releasingFrozen, setReleasingFrozen] = useState<FrozenStock | null>(null);
  const [releaseAction, setReleaseAction] = useState<"confirm" | "cancel" | null>(null);
  const [releaseCustomerId, setReleaseCustomerId] = useState("");
  const [releaseNote, setReleaseNote] = useState("");
  // Inline field errors (shown under the field, announced to screen readers)
  const [addSnError, setAddSnError] = useState("");
  const [outSnError, setOutSnError] = useState("");
  const [freezeSnError, setFreezeSnError] = useState("");
  const [pickerResults, setPickerResults] = useState(-1);
  const [exitConfirm, setExitConfirm] = useState<{ isOpen: boolean; onDiscard: () => void } | null>(null);

  const isAddDirty = addPn.trim() !== "" || addSnList.length > 0 || addQty.trim() !== "" || addNote.trim() !== "";
  const isOutDirty = outPn.trim() !== "" || outSelectedSns.length > 0 || outQty.trim() !== "" || outNote.trim() !== "";
  const isFreezeDirty = freezePn.trim() !== "" || freezeSelectedSns.length > 0 || freezeQty.trim() !== "" || freezeNote.trim() !== "";

  const handleAddCloseAttempt = () => {
    if (isAddDirty) setExitConfirm({ isOpen: true, onDiscard: () => { setIsAddOpen(false); resetAdd(); setExitConfirm(null); } });
    else { setIsAddOpen(false); resetAdd(); }
  };

  const handleOutCloseAttempt = () => {
    if (isOutDirty) setExitConfirm({ isOpen: true, onDiscard: () => { setIsOutOpen(false); resetOut(); setExitConfirm(null); } });
    else { setIsOutOpen(false); resetOut(); }
  };

  const handleFreezeCloseAttempt = () => {
    if (isFreezeDirty) setExitConfirm({ isOpen: true, onDiscard: () => { setIsFreezeOpen(false); resetFreeze(); setExitConfirm(null); } });
    else { setIsFreezeOpen(false); resetFreeze(); }
  };

  // ─── Part number lookup helpers ───
  const lookupProductAsync = async (pn: string): Promise<Product | null> => {
    if (pn.trim().length < 2) return null;
    const { data } = await supabase.from('products').select('*').ilike('part_number', escapeLike(pn.trim())).maybeSingle();
    if (data) {
      return { id: data.id, partNumber: data.part_number, name: data.name, trackingType: data.tracking_type, quantity: data.quantity, serialNumbers: data.serial_numbers || [], category: data.category, supplierName: data.supplier_name, lastUpdated: data.last_updated } as Product;
    }
    return null;
  };

  const handleAddPnChange = async (v: string) => {
    setAddPn(v);
    const found = await lookupProductAsync(v);
    setAddFoundProduct(found);
    setAddSnList([]);
    setAddQty("");
  };

  const handleOutPnChange = async (v: string) => {
    setOutPn(v);
    const found = await lookupProductAsync(v);
    setOutFoundProduct(found);
    setOutSelectedSns([]);
    setOutSnInput("");
    setOutQty("");
  };

  const handleFreezePnChange = async (v: string) => {
    setFreezePn(v);
    const found = await lookupProductAsync(v);
    setFreezeFoundProduct(found);
    setFreezeSelectedSns([]);
    setFreezeQty("");
  };

  // ─── Reset helpers ───
  const resetAdd = () => { setAddSnError(""); setPickerResults(-1); setAddPn(""); setAddFoundProduct(null); setAddSnInput(""); setAddSnList([]); setAddQty(""); setAddNote(""); };
  const resetOut = () => { setOutSnError(""); setPickerResults(-1); setOutPn(""); setOutFoundProduct(null); setOutSelectedSns([]); setOutSnInput(""); setOutQty(""); setOutCustomerId(""); setOutNote(""); };
  const resetFreeze = () => { setFreezeSnError(""); setPickerResults(-1); setFreezePn(""); setFreezeFoundProduct(null); setFreezeSelectedSns([]); setFreezeSnInput(""); setFreezeQty(""); setFreezeCustomerId(""); setFreezeNote(""); };

  // ─── Picked from the product list ───
  const pickAddProduct = (p: Product) => { setAddPn(p.partNumber); setAddFoundProduct(p); setAddSnList([]); setAddQty(""); setAddSnError(""); };
  const pickOutProduct = (p: Product) => { setOutPn(p.partNumber); setOutFoundProduct(p); setOutSelectedSns([]); setOutSnInput(""); setOutQty(""); setOutSnError(""); };
  const pickFreezeProduct = (p: Product) => { setFreezePn(p.partNumber); setFreezeFoundProduct(p); setFreezeSelectedSns([]); setFreezeQty(""); setFreezeSnError(""); };

  // ─── Open handlers ───
  const openAddStock = (product?: Product) => {
    resetAdd();
    setIsAddOpen(true);
    // Re-read the product so serial numbers and stock are current (callers may pass a partial row).
    if (product) handleAddPnChange(product.partNumber);
  };
  const openOutStock = (product?: Product) => {
    resetOut();
    if (product) { setOutPn(product.partNumber); setOutFoundProduct(product); }
    setIsOutOpen(true);
  };
  const openFreezeStock = (product?: Product) => {
    resetFreeze();
    if (product) { setFreezePn(product.partNumber); setFreezeFoundProduct(product); }
    setIsFreezeOpen(true);
  };
  const openFreezeList = () => setIsFreezeListOpen(true);

  // ─── Add SN to staged list ───
  const handleAddSn = () => {
    const sn = addSnInput.trim();
    if (!sn) return;
    if (addFoundProduct && addFoundProduct.serialNumbers.includes(sn)) {
      setAddSnError(`${sn} is already in stock for this product.`); return;
    }
    if (addSnList.includes(sn)) { setAddSnError(`${sn} is already in the list below.`); return; }
    setAddSnList([...addSnList, sn]);
    setAddSnInput("");
    setAddSnError("");
  };

  // ─── Toggle SN selection (Freeze) ───
  const toggleSn = (sn: string, list: string[], setList: (v: string[]) => void) => {
    setList(list.includes(sn) ? list.filter((s) => s !== sn) : [...list, sn]);
  };

  // ─── Scan SN to remove (Out Stock) ───
  const handleOutSnScan = () => {
    const sn = outSnInput.trim();
    if (!sn) return;
    if (!outFoundProduct) return;
    if (!outFoundProduct.serialNumbers.includes(sn)) {
      setOutSnError(`${sn} is not in stock for this product.`); return;
    }
    if (outSelectedSns.includes(sn)) {
      setOutSnError(`${sn} is already in the list below.`); return;
    }
    setOutSelectedSns([...outSelectedSns, sn]);
    setOutSnInput("");
    setOutSnError("");
  };

  // ─── Scan SN to freeze (Freeze Stock) ───
  const handleFreezeSnScan = () => {
    const sn = freezeSnInput.trim();
    if (!sn) return;
    if (!freezeFoundProduct) return;
    if (!freezeFoundProduct.serialNumbers.includes(sn)) {
      setFreezeSnError(`${sn} is not in stock for this product.`); return;
    }
    if (freezeSelectedSns.includes(sn)) {
      setFreezeSnError(`${sn} is already in the list below.`); return;
    }
    setFreezeSelectedSns([...freezeSelectedSns, sn]);
    setFreezeSnInput("");
    setFreezeSnError("");
  };

  // ─── CONFIRM Add Stock ───
  const executeAddStock = async () => {
    if (!addFoundProduct) return;
    if (addFoundProduct.trackingType === "SN") {
      if (addSnList.length === 0) { toast.error("Add at least one serial number"); return; }
      const dup = addSnList.find((sn) => addFoundProduct.serialNumbers.includes(sn));
      if (dup) { toast.error(`SN "${dup}" already exists`); return; }
      const opId = crud.startOperation("stock-in", `Adding ${addSnList.length} SN(s)…`);
      try {
        await applyStockChange(addFoundProduct.id, { addSerials: addSnList });
        await addAuditLog({ userName: currentUser?.name || "Unknown", userEmail: currentUser?.email || "", action: "Stock-In", itemName: addFoundProduct.name, changeDetail: `+${addSnList.length} SN${addSnList.length > 1 ? "s" : ""}: ${addSnList.join(", ")}`, note: addNote });
        crud.completeOperation(opId, `+${addSnList.length} SN(s) added`);
      } catch (err: any) { crud.failOperation(opId, err?.message || "Failed to add stock"); }
    } else {
      const qty = parseInt(addQty);
      if (isNaN(qty) || qty <= 0) { toast.error("Enter a valid quantity"); return; }
      const opId = crud.startOperation("stock-in", `Adding ${qty} units…`);
      try {
        await applyStockChange(addFoundProduct.id, { quantityDelta: qty });
        await addAuditLog({ userName: currentUser?.name || "Unknown", userEmail: currentUser?.email || "", action: "Stock-In", itemName: addFoundProduct.name, changeDetail: `+${qty} QTY`, note: addNote });
        crud.completeOperation(opId, `+${qty} units added`);
      } catch (err: any) { crud.failOperation(opId, err?.message || "Failed to add stock"); }
    }
    setIsAddOpen(false);
    resetAdd();
  };

  // ─── CONFIRM Out Stock ───
  const executeOutStock = async () => {
    if (!outFoundProduct) return;
    const customer = outCustomerId && outCustomerId !== "none" ? customers.find((c) => c.id === outCustomerId) : undefined;
    if (outFoundProduct.trackingType === "SN") {
      if (outSelectedSns.length === 0) { toast.error("Select at least one serial number"); return; }
      const opId = crud.startOperation("stock-out", `Moving out ${outSelectedSns.length} SN(s)…`);
      try {
        await applyStockChange(outFoundProduct.id, { removeSerials: outSelectedSns });
        await addOutgoingSale({ customerId: customer?.id || "", customerName: customer?.name || "—", productId: outFoundProduct.id, productName: outFoundProduct.name, partNumber: outFoundProduct.partNumber, trackingType: "SN", serialNumbers: outSelectedSns, quantity: outSelectedSns.length, note: outNote });
        await addAuditLog({ userName: currentUser?.name || "Unknown", userEmail: currentUser?.email || "", action: "Stock-Out", itemName: outFoundProduct.name, changeDetail: `-${outSelectedSns.length} SN${outSelectedSns.length > 1 ? "s" : ""}: ${outSelectedSns.join(", ")}`, customerName: customer?.name, note: outNote });
        crud.completeOperation(opId, `${outSelectedSns.length} SN(s) moved out`);
      } catch (err: any) { crud.failOperation(opId, err?.message || "Failed to out stock"); }
    } else {
      const qty = parseInt(outQty);
      if (isNaN(qty) || qty <= 0) { toast.error("Enter a valid quantity"); return; }
      if (qty > outFoundProduct.quantity) { toast.error(`Only ${outFoundProduct.quantity} units available`); return; }
      const opId = crud.startOperation("stock-out", `Moving out ${qty} units…`);
      try {
        await applyStockChange(outFoundProduct.id, { quantityDelta: -qty });
        await addOutgoingSale({ customerId: customer?.id || "", customerName: customer?.name || "—", productId: outFoundProduct.id, productName: outFoundProduct.name, partNumber: outFoundProduct.partNumber, trackingType: "QTY", serialNumbers: [], quantity: qty, note: outNote });
        await addAuditLog({ userName: currentUser?.name || "Unknown", userEmail: currentUser?.email || "", action: "Stock-Out", itemName: outFoundProduct.name, changeDetail: `-${qty} QTY`, customerName: customer?.name, note: outNote });
        crud.completeOperation(opId, `${qty} unit(s) moved out`);
      } catch (err: any) { crud.failOperation(opId, err?.message || "Failed to out stock"); }
    }
    setIsOutOpen(false);
    resetOut();
  };

  // ─── CONFIRM Freeze Stock ───
  const executeFreezeStock = async () => {
    if (!freezeFoundProduct) return;
    if (freezeFoundProduct.trackingType === "SN") {
      if (freezeSelectedSns.length === 0) { toast.error("Select at least one serial number"); return; }
      const opId = crud.startOperation("freeze", `Freezing ${freezeSelectedSns.length} SN(s)…`);
      try {
        await applyStockChange(freezeFoundProduct.id, { removeSerials: freezeSelectedSns });
        const customer = freezeCustomerId && freezeCustomerId !== "none" ? customers.find((c) => c.id === freezeCustomerId) : undefined;
        await addFrozenStock({ productId: freezeFoundProduct.id, productName: freezeFoundProduct.name, partNumber: freezeFoundProduct.partNumber, trackingType: "SN", serialNumbers: freezeSelectedSns, quantity: freezeSelectedSns.length, frozenBy: currentUser?.name || "Unknown", frozenByEmail: currentUser?.email || "", customerName: customer?.name || undefined, note: freezeNote || undefined });
        await addAuditLog({ userName: currentUser?.name || "Unknown", userEmail: currentUser?.email || "", action: "Frozen", itemName: freezeFoundProduct.name, changeDetail: `Frozen ${freezeSelectedSns.length} SN${freezeSelectedSns.length > 1 ? "s" : ""}: ${freezeSelectedSns.join(", ")}`, customerName: customer?.name || undefined, note: freezeNote });
        crud.completeOperation(opId, `${freezeSelectedSns.length} SN(s) frozen`);
      } catch (err: any) { crud.failOperation(opId, err?.message || "Failed to freeze stock"); }
    } else {
      const qty = parseInt(freezeQty);
      if (isNaN(qty) || qty <= 0) { toast.error("Enter a valid quantity"); return; }
      if (qty > freezeFoundProduct.quantity) { toast.error(`Only ${freezeFoundProduct.quantity} units available`); return; }
      const opId = crud.startOperation("freeze", `Freezing ${qty} units…`);
      try {
        await applyStockChange(freezeFoundProduct.id, { quantityDelta: -qty });
        const customer = freezeCustomerId && freezeCustomerId !== "none" ? customers.find((c) => c.id === freezeCustomerId) : undefined;
        await addFrozenStock({ productId: freezeFoundProduct.id, productName: freezeFoundProduct.name, partNumber: freezeFoundProduct.partNumber, trackingType: "QTY", serialNumbers: [], quantity: qty, frozenBy: currentUser?.name || "Unknown", frozenByEmail: currentUser?.email || "", customerName: customer?.name || undefined, note: freezeNote || undefined });
        await addAuditLog({ userName: currentUser?.name || "Unknown", userEmail: currentUser?.email || "", action: "Frozen", itemName: freezeFoundProduct.name, changeDetail: `Frozen ${qty} QTY`, customerName: customer?.name || undefined, note: freezeNote });
        crud.completeOperation(opId, `${qty} unit(s) frozen`);
      } catch (err: any) { crud.failOperation(opId, err?.message || "Failed to freeze stock"); }
    }
    setIsFreezeOpen(false);
    resetFreeze();
  };

  // ─── Release frozen stock ───
  const executeRelease = async () => {
    if (!releasingFrozen || !releaseAction) return;
    const action = releaseAction;
    const frozen = releasingFrozen;
    const opId = crud.startOperation("release", action === "confirm" ? "Confirming out…" : "Returning stock…");
    try {
      if (action === "confirm") {
        const customer = releaseCustomerId && releaseCustomerId !== "none" ? customers.find((c) => c.id === releaseCustomerId) : undefined;
        const custName = customer?.name || frozen.customerName || "—";
        await addOutgoingSale({ customerId: customer?.id || "", customerName: custName, productId: frozen.productId, productName: frozen.productName, partNumber: frozen.partNumber, trackingType: frozen.trackingType, serialNumbers: frozen.serialNumbers, quantity: frozen.trackingType === "SN" ? frozen.serialNumbers.length : frozen.quantity, note: releaseNote || frozen.note || "" });
        await releaseFrozenStock(frozen.id, action);
        await addAuditLog({ userName: currentUser?.name || "Unknown", userEmail: currentUser?.email || "", action: "Released", itemName: frozen.productName, changeDetail: frozen.trackingType === "SN" ? `-${frozen.serialNumbers.length} SNs (released from freeze)` : `-${frozen.quantity} QTY (released from freeze)`, customerName: custName, note: releaseNote || frozen.note });
        crud.completeOperation(opId, `Stock confirmed out`);
      } else {
        await releaseFrozenStock(frozen.id, action);
        await addAuditLog({ userName: currentUser?.name || "Unknown", userEmail: currentUser?.email || "", action: "Cancelled", itemName: frozen.productName, changeDetail: frozen.trackingType === "SN" ? `Returned ${frozen.serialNumbers.length} SNs to stock` : `Returned ${frozen.quantity} QTY to stock`, note: frozen.note });
        crud.completeOperation(opId, `Stock returned to inventory`);
      }
    } catch (err: any) { crud.failOperation(opId, err?.message || "Release failed"); }
    setReleasingFrozen(null);
    setReleaseAction(null);
    setReleaseCustomerId("");
    setReleaseNote("");
  };



  const handleAddCustomer = async () => {
    if (!newCustomer.name || !newCustomer.email || !newCustomer.phone) { toast.error("Name, email and phone required"); return; }
    const opId = crud.startOperation("create", `Adding "${newCustomer.name}"…`);
    try {
      const newId = await addCustomer(newCustomer);
      crud.completeOperation(opId, `Customer "${newCustomer.name}" added`);
      if (addCustomerSource === "out") setOutCustomerId(newId);
      if (addCustomerSource === "freeze") setFreezeCustomerId(newId);
      if (addCustomerSource === "release") setReleaseCustomerId(newId);
    } catch { crud.failOperation(opId, "Failed to add customer"); }
    setNewCustomer({ name: "", email: "", phone: "", address: "", country: "" });
    setIsAddCustomerOpen(false);
  };

  const canDoAddStock = () => {
    if (!addFoundProduct) return false;
    if (addFoundProduct.trackingType === "SN") return addSnList.length > 0;
    return !!(addQty && parseInt(addQty) > 0);
  };

  const canDoOutStock = () => {
    if (!outFoundProduct) return false;
    if (outFoundProduct.trackingType === "SN") return outSelectedSns.length > 0;
    return !!(outQty && parseInt(outQty) > 0 && parseInt(outQty) <= outFoundProduct.quantity);
  };

  const canDoFreezeStock = () => {
    if (!freezeFoundProduct) return false;
    if (freezeFoundProduct.trackingType === "SN") return freezeSelectedSns.length > 0;
    return !!(freezeQty && parseInt(freezeQty) > 0 && parseInt(freezeQty) <= freezeFoundProduct.quantity);
  };

  return (
    <QuickActionsContext.Provider value={{ openAddStock, openOutStock, openFreezeStock, openFreezeList, canAdd, canOut, canFreeze, frozenCount: frozenStocks.length }}>
      {children}


      {/* ═══ ADD STOCK MODAL ═══ */}
      <Dialog open={isAddOpen} onOpenChange={handleAddCloseAttempt}>
        <DialogContent 
          className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl"
          onPointerDownOutside={(e) => { if (isAddDirty) e.preventDefault(); }}
          onEscapeKeyDown={(e) => { if (isAddDirty) e.preventDefault(); }}
        >
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-primary sap:hidden!">
                <ArrowDownToLine className="w-5 h-5 text-white" />
              </div>
              <div>
                <DialogTitle>Stock in</DialogTitle>
                <DialogDescription>Add incoming stock to an existing product</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Part Number */}
            <div className="space-y-1.5">
              <Label htmlFor="add-pn" className="text-base">Product <span className="text-sm font-normal text-muted-foreground">(required)</span></Label>
              <ProductPicker
                id="add-pn"
                value={addPn}
                onValueChange={handleAddPnChange}
                onSelect={pickAddProduct}
                selected={addFoundProduct}
                onResultsChange={setPickerResults}
                autoFocus={!addFoundProduct}
              />
            </div>

            {/* Not found warning */}
            {pickerResults === 0 && !addFoundProduct && (
              <div className="rounded-xl p-3 border border-warning-border bg-warning-soft flex items-center gap-2" role="status">
                <AlertTriangle className="w-4 h-4 text-warning shrink-0" aria-hidden="true" />
                <p className="text-sm text-warning">No product matches. New products are added from Inventory, Add New Product.</p>
              </div>
            )}

            {/* Existing product card */}
            {addFoundProduct && (
              <>
                <ProductCard product={addFoundProduct} />
                {/* SN input */}
                {addFoundProduct.trackingType === "SN" && (
                  <div className="space-y-2">
                    <Label htmlFor="add-sn" className="text-base">Serial numbers <span className="text-sm font-normal text-muted-foreground">(required, scan or type, then Enter)</span></Label>
                    <div className="flex gap-2">
                      <Input
                        id="add-sn"
                        autoFocus
                        placeholder="Scan or type serial number"
                        aria-invalid={!!addSnError}
                        aria-describedby={addSnError ? "add-sn-error" : undefined}
                        value={addSnInput}
                        onChange={(e) => { setAddSnInput(e.target.value); setAddSnError(""); }}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddSn(); } }}
                        className="rounded-xl h-12 text-base font-mono flex-1 bg-yellow-50 border-yellow-200 focus:bg-white"
                      />
                      <Button type="button" variant="outline" className="rounded-xl shrink-0 h-12 w-12" onClick={handleAddSn} aria-label="Add serial number">
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    </div>
                    {addSnError && <p id="add-sn-error" role="alert" className="text-sm font-medium text-danger">{addSnError}</p>}
                    {addSnList.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {addSnList.map((sn) => (
                          <span key={sn} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono bg-success-soft text-success border border-success-border">
                            {sn}
                            <button type="button" aria-label={`Remove ${sn}`} onClick={() => setAddSnList(addSnList.filter((s) => s !== sn))} className="-mr-1 ml-0.5 rounded p-1 hover:bg-success-border"><X className="w-3 h-3" aria-hidden="true" /></button>
                          </span>
                        ))}
                      </div>
                    )}
                    {addSnList.length > 0 && (
                      <p className="text-xs text-muted-foreground">{addSnList.length} SN(s) staged</p>
                    )}
                  </div>
                )}
                {/* QTY input */}
                {addFoundProduct.trackingType === "QTY" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="add-qty" className="text-base">Quantity to add <span className="text-sm font-normal text-muted-foreground">(required)</span></Label>
                    <Input id="add-qty" autoFocus inputMode="numeric" type="number" min="1" placeholder="Enter quantity" value={addQty} onChange={(e) => setAddQty(e.target.value)} className="rounded-xl h-12 text-lg font-bold text-center bg-slate-50 border-slate-300 focus:bg-white" />
                    {addQty && parseInt(addQty) > 0 && (
                      <p className="text-sm font-semibold text-success tabular-nums">Stock after: {addFoundProduct.quantity} → {addFoundProduct.quantity + parseInt(addQty)} units</p>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Note */}
            {addFoundProduct && (
              <div className="space-y-1.5">
                <Label htmlFor="add-note">Note <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input id="add-note" placeholder="e.g. New shipment from supplier" value={addNote} onChange={(e) => setAddNote(e.target.value)} className="rounded-xl" />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" className="rounded-xl h-12 px-6 sap:sm:order-last sap:border-transparent sap:bg-transparent" onClick={() => { setIsAddOpen(false); resetAdd(); }}>Cancel</Button>
            <Button
              className="rounded-xl h-12 px-8 text-base font-bold text-white w-full sm:w-auto"
              style={{ background: "var(--primary)" }}
              disabled={!canDoAddStock()}
              onClick={() => setConfirmAddOpen(true)}
            >
              <ArrowDownToLine className="w-5 h-5 mr-2" />Add Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* Confirm Add Stock */}
      <ConfirmDialog
        open={confirmAddOpen}
        onClose={() => setConfirmAddOpen(false)}
        onConfirm={executeAddStock}
        title="Confirm Add Stock"
        icon={<ArrowDownToLine className="w-5 h-5 text-primary" />}
        description={
          <div className="space-y-1">
            {addFoundProduct && (
              <>
                <p>Adding to: <strong>{addFoundProduct.name}</strong></p>
                {addFoundProduct.trackingType === "SN"
                  ? <p>{addSnList.length} serial number(s): <span className="font-mono text-xs">{addSnList.join(", ")}</span></p>
                  : <p>Quantity: <strong>+{addQty}</strong> units</p>}
              </>
            )}
          </div>
        }
        confirmLabel="Confirm Add Stock"
        confirmStyle={{ background: "var(--primary)" }}
      />

      {/* ═══ OUT STOCK MODAL ═══ */}
      <Dialog open={isOutOpen} onOpenChange={handleOutCloseAttempt}>
        <DialogContent 
          className="max-w-lg sm:max-w-[540px] max-h-[90vh] overflow-y-auto rounded-2xl"
          onPointerDownOutside={(e) => { if (isOutDirty) e.preventDefault(); }}
          onEscapeKeyDown={(e) => { if (isOutDirty) e.preventDefault(); }}
        >
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-primary sap:hidden!">
                <ArrowUpFromLine className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              <div>
                <DialogTitle>Stock out</DialogTitle>
                <DialogDescription>Move stock out of inventory</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="out-pn" className="text-base">Product <span className="text-sm font-normal text-muted-foreground">(required)</span></Label>
              <ProductPicker
                id="out-pn"
                value={outPn}
                onValueChange={handleOutPnChange}
                onSelect={pickOutProduct}
                selected={outFoundProduct}
                onResultsChange={setPickerResults}
                autoFocus={!outFoundProduct}
              />
            </div>

            {pickerResults === 0 && !outFoundProduct && (
              <div className="rounded-xl p-3 border border-danger-border bg-danger-soft" role="status">
                <p className="text-sm text-danger">No product matches that name or part number.</p>
              </div>
            )}

            {outFoundProduct && (
              <>
                <ProductCard product={outFoundProduct} />

                {outFoundProduct.trackingType === "SN" && (
                  <div className="space-y-2">
                    <Label htmlFor="out-sn" className="text-base">Serial numbers <span className="text-sm font-normal text-muted-foreground">(required, scan or type, then Enter)</span></Label>
                    {outFoundProduct.serialNumbers.length === 0 ? (
                      <p className="text-sm text-danger font-semibold">No serial numbers available in inventory.</p>
                    ) : (
                      <>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <ScanLine className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input
                              id="out-sn"
                              autoFocus
                              placeholder="Scan or type serial number"
                              aria-invalid={!!outSnError}
                              aria-describedby={outSnError ? "out-sn-error" : undefined}
                              value={outSnInput}
                              onChange={(e) => { setOutSnInput(e.target.value); setOutSnError(""); }}
                              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleOutSnScan(); } }}
                              className="rounded-xl h-12 text-base font-mono pl-12 bg-yellow-50 border-yellow-200 focus:bg-white"
                            />
                          </div>
                          <Button type="button" variant="outline" className="rounded-xl shrink-0 h-12 w-12" onClick={handleOutSnScan} aria-label="Add serial number">
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                        {outSnError && <p id="out-sn-error" role="alert" className="text-sm font-medium text-danger">{outSnError}</p>}
                        <p className="text-xs text-muted-foreground">{outFoundProduct.serialNumbers.length} SNs available in inventory</p>
                        {outSelectedSns.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-warning">{outSelectedSns.length} SN(s) staged for out:</p>
                            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                              {outSelectedSns.map((sn) => (
                                <span key={sn} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono bg-warning-soft text-warning border border-warning-border">
                                  {sn}
                                  <button type="button" aria-label={`Remove ${sn}`} onClick={() => setOutSelectedSns(outSelectedSns.filter((s) => s !== sn))} className="-mr-1 rounded p-1 hover:bg-warning-border">
                                    <X className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {outFoundProduct.trackingType === "QTY" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="out-qty" className="text-base">Quantity to remove <span className="text-sm font-normal text-muted-foreground">(required, {outFoundProduct.quantity} available)</span></Label>
                    <Input id="out-qty" autoFocus inputMode="numeric" aria-invalid={!!outQty && parseInt(outQty) > outFoundProduct.quantity} aria-describedby="out-qty-help" type="number" min="1" max={outFoundProduct.quantity} placeholder="Enter quantity" value={outQty} onChange={(e) => setOutQty(e.target.value)} className="rounded-xl h-12 text-lg font-bold text-center bg-slate-50 border-slate-300 focus:bg-white" />
                    {outQty && parseInt(outQty) > 0 && parseInt(outQty) <= outFoundProduct.quantity && (
                      <p id="out-qty-help" className="text-sm font-semibold text-foreground tabular-nums">Stock after: {outFoundProduct.quantity} → {outFoundProduct.quantity - parseInt(outQty)} units</p>
                    )}
                    {outQty && parseInt(outQty) > outFoundProduct.quantity && (
                      <p id="out-qty-help" role="alert" className="text-sm font-semibold text-danger">Only {outFoundProduct.quantity} units in stock. Lower the quantity.</p>
                    )}
                  </div>
                )}

                {/* Customer (optional) */}
                <div className="space-y-1.5">
                  <Label htmlFor="out-customer">Customer <span className="text-muted-foreground font-normal">(optional)</span></Label>
                  <div className="flex gap-2">
                    <Select value={outCustomerId} onValueChange={setOutCustomerId}>
                      <SelectTrigger id="out-customer" className="rounded-xl flex-1"><SelectValue placeholder="Select customer" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— None —</SelectItem>
                        {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button type="button" variant="outline" size="icon" className="rounded-xl shrink-0" onClick={() => { setIsAddCustomerOpen(true); setAddCustomerSource("out"); }} aria-label="Add new customer"><Plus className="h-4 w-4" aria-hidden="true" /></Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="out-note">Reference / Note <span className="text-muted-foreground font-normal">(optional)</span></Label>
                  <Input id="out-note" placeholder="e.g. PO #123, delivery note" value={outNote} onChange={(e) => setOutNote(e.target.value)} className="rounded-xl" />
                </div>
              </>
            )}
          </div>

          <DialogFooter className="flex-wrap sm:space-x-0 gap-2 sm:gap-3 mt-4">
            <Button variant="outline" className="rounded-xl h-12 px-4 w-full sm:w-auto sap:sm:order-last sap:border-transparent sap:bg-transparent" onClick={() => { setIsOutOpen(false); resetOut(); }}>Cancel</Button>
            {outFoundProduct && canFreeze && (
              <Button
                variant="outline"
                className="rounded-xl h-12 px-4 gap-2 w-full sm:w-auto"
                style={{ borderColor: "var(--info)", color: "var(--info)" }}
                disabled={!canDoOutStock()}
                onClick={() => {
                  // Transfer to freeze form
                  setIsOutOpen(false);
                  setFreezePn(outPn);
                  setFreezeFoundProduct(outFoundProduct);
                  setFreezeSelectedSns(outSelectedSns);
                  setFreezeQty(outQty);
                  setFreezeCustomerId(outCustomerId);
                  setFreezeNote(outNote);
                  resetOut();
                  setConfirmFreezeOpen(true);
                }}
              >
                <Snowflake className="w-5 h-5" />Freeze Stock
              </Button>
            )}
            <Button
              className="rounded-xl h-12 px-6 text-sm sm:text-base font-bold w-full sm:w-auto"
              disabled={!canDoOutStock()}
              onClick={() => setConfirmOutOpen(true)}
            >
              <ArrowUpFromLine className="w-5 h-5 mr-2" />Confirm Out Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Customer (from out stock) */}
      <Dialog open={isAddCustomerOpen} onOpenChange={setIsAddCustomerOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader><DialogTitle>Add New Customer</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            {[
              { id: "nc-n", l: "Full Name *", k: "name", p: "Jane Doe" },
              { id: "nc-e", l: "Email *", k: "email", p: "jane@example.com" },
              { id: "nc-ph", l: "Phone *", k: "phone", p: "+1-555-0000" },
              { id: "nc-ad", l: "Address", k: "address", p: "Street, City" },
              { id: "nc-co", l: "Country", k: "country", p: "United States" },
            ].map((f) => (
              <div key={f.id} className="space-y-1.5">
                <Label htmlFor={f.id}>{f.l}</Label>
                <Input id={f.id} type={f.k === "phone" ? "tel" : f.k === "email" ? "email" : "text"} placeholder={f.p} value={(newCustomer as any)[f.k]} onChange={(e) => setNewCustomer({ ...newCustomer, [f.k]: e.target.value })} className="rounded-xl" />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setIsAddCustomerOpen(false)}>Cancel</Button>
            <Button className="rounded-xl text-white bg-primary" onClick={handleAddCustomer}>Add Customer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Out Stock */}
      <ConfirmDialog
        open={confirmOutOpen}
        onClose={() => setConfirmOutOpen(false)}
        onConfirm={executeOutStock}
        title="Confirm Out Stock"
        icon={<ArrowUpFromLine className="w-5 h-5 text-green-600" />}
        description={
          outFoundProduct ? (
            <div className="space-y-1">
              <p>Removing from: <strong>{outFoundProduct.name}</strong></p>
              {outFoundProduct.trackingType === "SN"
                ? <p>{outSelectedSns.length} SN(s): <span className="font-mono text-xs">{outSelectedSns.join(", ")}</span></p>
                : <p>Quantity: <strong>{outQty}</strong> units</p>}
              {outCustomerId && outCustomerId !== "none" && <p>Customer: <strong>{customers.find(c => c.id === outCustomerId)?.name}</strong></p>}
            </div>
          ) : "Are you sure?"
        }
        confirmLabel="Confirm Out Stock"
        confirmStyle={{ background: "var(--brand)", color: "var(--brand-foreground)" }}
      />

      {/* ═══ FREEZE STOCK MODAL ═══ */}
      <Dialog open={isFreezeOpen} onOpenChange={handleFreezeCloseAttempt}>
        <DialogContent 
          className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl"
          onPointerDownOutside={(e) => { if (isFreezeDirty) e.preventDefault(); }}
          onEscapeKeyDown={(e) => { if (isFreezeDirty) e.preventDefault(); }}
        >
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-info">
                <Snowflake className="w-5 h-5 text-white" />
              </div>
              <div>
                <DialogTitle>Freeze Stock</DialogTitle>
                <DialogDescription>Reserve stock — release manually later</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="frz-pn">Product <span className="text-sm font-normal text-muted-foreground">(required)</span></Label>
              <ProductPicker
                id="frz-pn"
                value={freezePn}
                onValueChange={handleFreezePnChange}
                onSelect={pickFreezeProduct}
                selected={freezeFoundProduct}
                onResultsChange={setPickerResults}
                autoFocus={!freezeFoundProduct}
              />
            </div>

            {pickerResults === 0 && !freezeFoundProduct && (
              <div className="rounded-xl p-3 border border-danger-border bg-danger-soft" role="status">
                <p className="text-sm text-danger">No product matches that name or part number.</p>
              </div>
            )}

            {freezeFoundProduct && (
              <>
                <ProductCard product={freezeFoundProduct} />

                {freezeFoundProduct.trackingType === "SN" && (
                  <div className="space-y-2">
                    <Label htmlFor="frz-sn">Serial numbers to freeze <span className="text-sm font-normal text-muted-foreground">(required, scan or type, then Enter)</span></Label>
                    {freezeFoundProduct.serialNumbers.length === 0 ? (
                      <p className="text-sm text-danger">No serial numbers available.</p>
                    ) : (
                      <>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                              id="frz-sn"
                              placeholder="Scan or type serial number…"
                              aria-invalid={!!freezeSnError}
                              aria-describedby={freezeSnError ? "frz-sn-error" : undefined}
                              value={freezeSnInput}
                              onChange={(e) => { setFreezeSnInput(e.target.value); setFreezeSnError(""); }}
                              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleFreezeSnScan(); } }}
                              className="rounded-xl font-mono pl-9"
                            />
                          </div>
                          <Button type="button" variant="outline" className="rounded-xl shrink-0" onClick={handleFreezeSnScan} aria-label="Add serial number">
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                        {freezeSnError && <p id="frz-sn-error" role="alert" className="text-sm font-medium text-danger">{freezeSnError}</p>}
                        <p className="text-xs text-muted-foreground">{freezeFoundProduct.serialNumbers.length} SNs available in inventory</p>
                        {freezeSelectedSns.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-info">{freezeSelectedSns.length} SN(s) staged to freeze:</p>
                            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                              {freezeSelectedSns.map((sn) => (
                                <span key={sn} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono bg-info-soft text-info border border-info-border">
                                  {sn}
                                  <button type="button" aria-label={`Remove ${sn}`} onClick={() => setFreezeSelectedSns(freezeSelectedSns.filter((s) => s !== sn))} className="-mr-1 rounded p-1 hover:bg-info-border">
                                    <X className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {freezeFoundProduct.trackingType === "QTY" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="frz-qty">Quantity to freeze <span className="text-sm font-normal text-muted-foreground">(required, {freezeFoundProduct.quantity} available)</span></Label>
                    <Input id="frz-qty" type="number" min="1" max={freezeFoundProduct.quantity} placeholder="Enter quantity" value={freezeQty} onChange={(e) => setFreezeQty(e.target.value)} className="rounded-xl" />
                    {freezeQty && parseInt(freezeQty) > 0 && parseInt(freezeQty) <= freezeFoundProduct.quantity && (
                      <p className="text-xs text-info">Remaining after freeze: {freezeFoundProduct.quantity - parseInt(freezeQty)} units</p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="frz-customer">Customer <span className="text-muted-foreground font-normal">(optional)</span></Label>
                  <div className="flex gap-2">
                    <Select value={freezeCustomerId} onValueChange={setFreezeCustomerId}>
                      <SelectTrigger id="frz-customer" className="rounded-xl flex-1"><SelectValue placeholder="Select customer" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— None —</SelectItem>
                        {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button type="button" variant="outline" size="icon" className="rounded-xl shrink-0" onClick={() => { setIsAddCustomerOpen(true); setAddCustomerSource("freeze"); }} aria-label="Add new customer"><Plus className="h-4 w-4" aria-hidden="true" /></Button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="frz-note">Note <span className="text-muted-foreground font-normal">(optional)</span></Label>
                  <Input id="frz-note" placeholder="Reason for freezing" value={freezeNote} onChange={(e) => setFreezeNote(e.target.value)} className="rounded-xl" />
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => { setIsFreezeOpen(false); resetFreeze(); }}>Cancel</Button>
            <Button
              className="rounded-xl text-white font-semibold"
              style={{ background: "var(--info)" }}
              disabled={!canDoFreezeStock()}
              onClick={() => setConfirmFreezeOpen(true)}
            >
              <Snowflake className="w-4 h-4 mr-1.5" />Freeze Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Freeze */}
      <ConfirmDialog
        open={confirmFreezeOpen}
        onClose={() => setConfirmFreezeOpen(false)}
        onConfirm={executeFreezeStock}
        title="Confirm Freeze Stock"
        icon={<Snowflake className="w-5 h-5 text-sky-500" />}
        description={
          freezeFoundProduct ? (
            <div className="space-y-1">
              <p>Freezing from: <strong>{freezeFoundProduct.name}</strong></p>
              {freezeFoundProduct.trackingType === "SN"
                ? <p>{freezeSelectedSns.length} SN(s): <span className="font-mono text-xs">{freezeSelectedSns.join(", ")}</span></p>
                : <p>Quantity: <strong>{freezeQty}</strong> units</p>}
              {freezeCustomerId && freezeCustomerId !== "none" && <p>Customer: <strong>{customers.find(c => c.id === freezeCustomerId)?.name}</strong></p>}
              <p className="text-muted-foreground text-xs mt-1">Stock will be held until manually released.</p>
            </div>
          ) : "Are you sure?"
        }
        confirmLabel="Freeze"
        confirmStyle={{ background: "var(--info)" }}
      />

      {/* ═══ FREEZE LIST MODAL ═══ */}
      <Dialog open={isFreezeListOpen} onOpenChange={setIsFreezeListOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-info-strong">
                <List className="w-5 h-5 text-white" />
              </div>
              <div>
                <DialogTitle>Frozen Stock List</DialogTitle>
                <DialogDescription>{frozenStocks.length} item{frozenStocks.length !== 1 ? "s" : ""} currently frozen</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="py-2">
            {frozenStocks.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Snowflake className="w-10 h-10 mx-auto mb-2 opacity-20" />
                <p>No frozen stock items</p>
              </div>
            ) : (
              <div className="space-y-3">
                {frozenStocks.map((frozen) => (
                  <div key={frozen.id} className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="p-4 flex flex-col sm:flex-row sm:items-start gap-3">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-info-soft">
                        <Snowflake className="w-4 h-4 text-sky-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-900">{frozen.productName}</p>
                        <p className="text-xs font-mono text-muted-foreground">{frozen.partNumber}</p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {frozen.trackingType === "SN" ? (
                            <span className="text-xs px-2 py-0.5 rounded-lg bg-background text-primary">
                              {frozen.serialNumbers.length} SN: {frozen.serialNumbers.join(", ")}
                            </span>
                          ) : (
                            <span className="text-xs px-2 py-0.5 rounded-lg bg-background text-primary">
                              {frozen.quantity} QTY
                            </span>
                          )}
                          {frozen.customerName && (
                            <span className="text-xs px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600">
                              For: {frozen.customerName}
                            </span>
                          )}
                        </div>
                        {frozen.note && <p className="text-xs text-muted-foreground mt-1">{frozen.note}</p>}
                        <p className="text-xs text-muted-foreground mt-1">
                          Frozen by {frozen.frozenBy} · {new Date(frozen.timestamp).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                        <Button
                          size="sm"
                          className="rounded-lg text-xs text-white gap-1"
                          style={{ background: "var(--brand)", color: "var(--brand-foreground)" }}
                          onClick={() => {
                            setReleasingFrozen(frozen);
                            setReleaseAction("confirm");
                            const cId = customers.find(c => c.name === frozen.customerName)?.id;
                            setReleaseCustomerId(cId || "none");
                            setReleaseNote(frozen.note || "");
                          }}
                        >
                          <Check className="w-3 h-3" />Confirm Out
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-lg text-xs gap-1 border-danger-border text-danger hover:bg-danger-soft"
                          onClick={() => { setReleasingFrozen(frozen); setReleaseAction("cancel"); }}
                        >
                          <X className="w-3 h-3" />Return Stock
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setIsFreezeListOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!(releasingFrozen && releaseAction === "confirm")} onOpenChange={(v) => { if (!v) { setReleasingFrozen(null); setReleaseAction(null); } }}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-green-100"><Check className="w-5 h-5 text-green-600" /></div>
              <div>
                <DialogTitle>Confirm Out Frozen Stock</DialogTitle>
                <DialogDescription>Finalize stock out for {releasingFrozen?.productName}</DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="text-sm bg-slate-50 p-3 rounded-xl border border-slate-100">
              {releasingFrozen?.trackingType === "SN" ? (
                <p>SNs: <span className="font-mono text-xs">{releasingFrozen.serialNumbers.join(", ")}</span></p>
              ) : (
                <p>Quantity: <strong>{releasingFrozen?.quantity}</strong> units</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rel-customer">Customer <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <div className="flex gap-2">
                <Select value={releaseCustomerId} onValueChange={setReleaseCustomerId}>
                  <SelectTrigger id="rel-customer" className="rounded-xl flex-1"><SelectValue placeholder="Select customer" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— None —</SelectItem>
                    {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button type="button" variant="outline" size="icon" className="rounded-xl shrink-0" onClick={() => { setIsAddCustomerOpen(true); setAddCustomerSource("release"); }} aria-label="Add new customer"><Plus className="h-4 w-4" aria-hidden="true" /></Button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rel-note">Reference / Note <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input id="rel-note" placeholder="e.g. PO #123, delivery note" value={releaseNote} onChange={(e) => setReleaseNote(e.target.value)} className="rounded-xl" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => { setReleasingFrozen(null); setReleaseAction(null); }}>Cancel</Button>
            <Button className="rounded-xl font-semibold bg-brand hover:bg-brand/90 text-brand-foreground" onClick={executeRelease}>
              <Check className="w-4 h-4 mr-1.5" />Confirm Out Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!(releasingFrozen && releaseAction === "cancel")}
        onClose={() => { setReleasingFrozen(null); setReleaseAction(null); }}
        onConfirm={executeRelease}
        title="Return to Stock"
        icon={<X className="w-5 h-5 text-danger" />}
        description={
          releasingFrozen ? (
            <div className="space-y-1">
              <p>Return frozen stock of: <strong>{releasingFrozen.productName}</strong></p>
              {releasingFrozen.trackingType === "SN"
                ? <p>SNs: <span className="font-mono text-xs">{releasingFrozen.serialNumbers.join(", ")}</span></p>
                : <p>Quantity: <strong>{releasingFrozen.quantity}</strong> units</p>}
              <p className="text-muted-foreground text-xs">Stock will be returned to the available inventory.</p>
            </div>
          ) : ""
        }
        confirmLabel="Return to Stock"
        confirmStyle={{ background: "var(--danger)" }}
      />

      {/* Discard Changes Confirmation */}
      <ConfirmDialog
        open={exitConfirm?.isOpen ?? false}
        onClose={() => setExitConfirm(null)}
        onConfirm={exitConfirm?.onDiscard || (() => {})}
        title="Discard Changes?"
        description="You have unsaved information in this form. Are you sure you want to close it? All progress will be lost."
        confirmLabel="Discard & Exit"
        confirmStyle={{ background: "var(--danger)" }}
        icon={<AlertTriangle className="w-5 h-5 text-danger" />}
      />
    </QuickActionsContext.Provider>
  );
}
