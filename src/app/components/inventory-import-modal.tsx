import React, { useState } from "react";
import { FileSpreadsheet, Download, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "./ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { useAuth } from "./auth-context";
import { useCrudProgress } from "./crud-progress";
import { Product } from "../../lib/types";
import * as XLSX from "xlsx";
import { supabase } from "../../lib/supabase";
import { applyStockChange, escapeLike } from "../../lib/stock";

// ── Import Products Modal ──────────────────────────────────────────
export function ImportProductsModal({ onClose, onSuccess }: { onClose: () => void, onSuccess: () => void }) {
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
