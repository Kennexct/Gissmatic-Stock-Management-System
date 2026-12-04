import React, { useState } from "react";
import { Plus, Truck, Search, Pencil } from "./icons";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "./ui/dialog";
import { useAuth } from "./auth-context";
import { useCrudProgress } from "./crud-progress";
import { Supplier } from "../../lib/types";
import { toast } from "sonner";

type SupplierForm = { name: string; phone: string; email: string; address: string; country: string };
const emptyForm: SupplierForm = { name: "", phone: "", email: "", address: "", country: "" };

const SUPPLIER_FIELDS = [
  { id: "s-name", label: "Supplier Name *", key: "name", placeholder: "ABC Distributors Inc", type: "text" },
  { id: "s-phone", label: "Phone Number *", key: "phone", placeholder: "+1-555-0123", type: "tel" },
  { id: "s-email", label: "Email Address *", key: "email", placeholder: "contact@supplier.com", type: "email" },
  { id: "s-addr", label: "Address", key: "address", placeholder: "123 Main Street, City", type: "text" },
  { id: "s-country", label: "Country", key: "country", placeholder: "United States", type: "text" },
];

// ── Defined OUTSIDE Suppliers to prevent remounting on every render ──
function SupplierFormFields({ data, onChange, idPrefix = "" }: {
  data: SupplierForm;
  onChange: (d: SupplierForm) => void;
  idPrefix?: string;
}) {
  return (
    <div className="space-y-4 py-3">
      {SUPPLIER_FIELDS.map((f) => (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={`${idPrefix}${f.id}`}>{f.label}</Label>
          <Input
            id={`${idPrefix}${f.id}`}
            type={f.type}
            placeholder={f.placeholder}
            value={(data as any)[f.key]}
            onChange={(e) => onChange({ ...data, [f.key]: e.target.value })}
            className="rounded-xl"
          />
        </div>
      ))}
    </div>
  );
}

export function Suppliers() {
  const { suppliers, addSupplier, updateSupplier } = useAuth();
  const crud = useCrudProgress();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [formData, setFormData] = useState<SupplierForm>(emptyForm);
  const [editForm, setEditForm] = useState<SupplierForm>(emptyForm);

  const filteredSuppliers = suppliers.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.country.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const validateForm = (form: SupplierForm) => {
    if (!form.name || !form.phone || !form.email) {
      toast.error("Please fill in required fields (Name, Phone, Email)"); return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email)) { toast.error("Enter a valid email address"); return false; }
    return true;
  };

  const handleAddSupplier = async () => {
    if (!validateForm(formData)) return;
    const opId = crud.startOperation("create", `Adding "${formData.name}"…`);
    try {
      await addSupplier(formData);
      crud.completeOperation(opId, `Supplier "${formData.name}" added`);
    } catch { crud.failOperation(opId, "Failed to add supplier"); }
    setIsAddModalOpen(false);
    setFormData(emptyForm);
  };

  const openEdit = (supplier: Supplier) => {
    setEditingSupplier(supplier);
    setEditForm({
      name: supplier.name,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      country: supplier.country,
    });
  };

  const handleEditSupplier = async () => {
    if (!editingSupplier) return;
    if (!validateForm(editForm)) return;
    const opId = crud.startOperation("update", `Updating "${editForm.name}"…`);
    try {
      await updateSupplier(editingSupplier.id, editForm);
      crud.completeOperation(opId, `Supplier "${editForm.name}" updated`);
    } catch { crud.failOperation(opId, "Failed to update supplier"); }
    setEditingSupplier(null);
    setEditForm(emptyForm);
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="lg:sticky lg:top-14 z-20 bg-background -mx-4 px-4 sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8 pt-1 lg:pt-6 pb-4 -mt-4 sm:-mt-5 lg:-mt-8 mb-2 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-primary">
            <Truck className="h-7 w-7 text-brand" />
            Suppliers
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">{suppliers.length} supplier{suppliers.length !== 1 ? "s" : ""} registered</p>
        </div>
        <Button
          onClick={() => setIsAddModalOpen(true)}
          size="header"
          className="text-white"
          style={{ background: "var(--primary)" }}
        >
          <Plus className="w-4 h-4" />Add Supplier
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, email or country…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 rounded-xl bg-white border-slate-200 h-10"
        />
      </div>

      {/* Supplier List */}
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        {filteredSuppliers.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <Truck className="mx-auto mb-2 h-10 w-10 opacity-20" />
            <p>{searchQuery ? `No suppliers matching "${searchQuery}"` : "No suppliers found. Add your first supplier."}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-slate-200 hover:bg-transparent">
                  <TableHead>Supplier</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead className="hidden xl:table-cell">Address</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead className="hidden lg:table-cell">Added</TableHead>
                  <TableHead className="text-right"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSuppliers.map((supplier) => (
                  <TableRow key={supplier.id} className="border-b border-slate-100">
                    <TableCell className="py-2.5 font-semibold text-slate-900">{supplier.name}</TableCell>
                    <TableCell className="text-sm">
                      <a href={`mailto:${supplier.email}`} className="text-primary hover:underline">{supplier.email}</a>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-slate-600">{supplier.phone}</TableCell>
                    <TableCell className="hidden max-w-[16rem] truncate text-sm text-slate-600 xl:table-cell" title={supplier.address}>{supplier.address || "—"}</TableCell>
                    <TableCell className="text-sm text-slate-600">{supplier.country || "—"}</TableCell>
                    <TableCell className="hidden whitespace-nowrap text-sm text-slate-600 lg:table-cell">{formatDate(supplier.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(supplier)}
                        aria-label={`Edit ${supplier.name}`}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-muted"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />Edit
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Add Supplier Modal */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Add New Supplier</DialogTitle>
            <DialogDescription>Enter supplier details to add to your system</DialogDescription>
          </DialogHeader>
          <SupplierFormFields data={formData} onChange={setFormData} idPrefix="add-" />
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => { setIsAddModalOpen(false); setFormData(emptyForm); }}>
              Cancel
            </Button>
            <Button className="rounded-xl text-white bg-primary" onClick={handleAddSupplier}>
              Add Supplier
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Supplier Modal */}
      <Dialog open={!!editingSupplier} onOpenChange={() => { setEditingSupplier(null); setEditForm(emptyForm); }}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary-soft">
                <Pencil className="w-4 h-4 text-primary" />
              </div>
              Edit Supplier
            </DialogTitle>
            <DialogDescription>Update supplier information for <span className="font-semibold">{editingSupplier?.name}</span></DialogDescription>
          </DialogHeader>
          <SupplierFormFields data={editForm} onChange={setEditForm} idPrefix="edit-" />
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => { setEditingSupplier(null); setEditForm(emptyForm); }}>
              Cancel
            </Button>
            <Button className="rounded-xl text-white bg-primary" onClick={handleEditSupplier}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
