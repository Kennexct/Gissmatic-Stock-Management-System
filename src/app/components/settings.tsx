import React, { useState } from "react";
import {
  Settings as SettingsIcon, User, Bell, Shield,
  Users, UserPlus, Trash2, AlertTriangle, ChevronDown, ChevronUp, Mail, Search, Database,
  Grid2X2, PlusCircle
} from "./icons";
import { AppearanceSettings } from "./appearance-settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Label } from "./ui/label";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "./ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "./ui/dialog";
import { useAuth } from "./auth-context";
import { StaffLoginDetailsDialog, StaffLoginDetails } from "./staff-login-details-dialog";
import { useCrudProgress } from "./crud-progress";
import { UserRole, User as UserType, UserPermissions } from "../../lib/types";
import { toast } from "sonner";
import { supabase } from "../../lib/supabase";

type SettingsTab = "profile" | "appearance" | "security" | "notifications" | "staff" | "data_inventory" | "categories";

const PERMISSION_GROUPS = [
  {
    group: "Quick Action Buttons",
    description: "Global floating quick-action visibility",
    items: [
      { key: "showQuickAddStock", label: "Show Add Stock Button", desc: "Floating quick-add stock button" },
      { key: "showQuickOutStock", label: "Show Out Stock Button", desc: "Floating quick out-stock button" },
    ],
  },
  {
    group: "Dashboard",
    description: "Main overview page access",
    items: [
      { key: "canAccessDashboard", label: "View Dashboard", desc: "Access the main dashboard overview" },
    ],
  },
  {
    group: "Inventory",
    description: "Part number & stock management",
    items: [
      { key: "canViewInventory", label: "View Inventory", desc: "Browse the full product list" },
      { key: "canAddStock", label: "Add Stock", desc: "Add stock to existing or new part numbers" },
      { key: "canStockIn", label: "Edit Products", desc: "Edit product details from inventory" },
      { key: "canOutStock", label: "Out Stock", desc: "Record outgoing stock movements" },
      { key: "canFreezeStock", label: "Freeze Stock", desc: "Freeze stock and manage freeze list" },
      { key: "canImportProducts", label: "Import Products", desc: "Bulk import inventory from CSV/Excel" },
    ],
  },
  {
    group: "Customers",
    description: "Customer data access",
    items: [
      { key: "canViewCustomers", label: "View Customers", desc: "Browse customer list and history" },
      { key: "canManageCustomers", label: "Manage Customers", desc: "Add and delete customers" },
    ],
  },
  {
    group: "Suppliers",
    description: "Supplier data access",
    items: [
      { key: "canViewSuppliers", label: "View Suppliers", desc: "Browse supplier list" },
      { key: "canManageSuppliers", label: "Manage Suppliers", desc: "Add and edit suppliers" },
    ],
  },
  {
    group: "Reports",
    description: "Analytics and export",
    items: [
      { key: "canViewReports", label: "View Reports", desc: "Access the reports page" },
      { key: "canExportReports", label: "Export Reports", desc: "Download PDF and Excel reports" },
    ],
  },
];

function PermissionToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="relative shrink-0 transition-all"
      style={{ width: "40px", height: "22px" }}
    >
      <div
        className="w-full h-full rounded-full transition-colors"
        style={{ background: value ? "var(--brand)" : "var(--switch-background)" }}
      />
      <div
        className="absolute top-0.5 rounded-full bg-white shadow-sm transition-all"
        style={{ width: "18px", height: "18px", transform: value ? "translateX(19px)" : "translateX(2px)" }}
      />
    </button>
  );
}

function StaffPermissionsPanel({ user, permissions, onSave, onDelete }: {
  user: UserType;
  permissions: UserPermissions;
  onSave: (updates: Partial<UserPermissions>) => void;
  onDelete?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState<UserPermissions>(permissions);
  const [isDirty, setIsDirty] = useState(false);

  // Reset draft when permissions prop changes (e.g. after save)
  React.useEffect(() => { setDraft(permissions); setIsDirty(false); }, [permissions]);

  const handleToggle = (key: string, val: boolean) => {
    setDraft(prev => ({ ...prev, [key]: val }));
    setIsDirty(true);
  };

  const handleSave = () => {
    onSave(draft);
    setIsDirty(false);
  };

  const handleEnableAll = () => {
    const all: Partial<UserPermissions> = {};
    PERMISSION_GROUPS.flatMap(g => g.items).forEach(item => (all[item.key as keyof UserPermissions] = true as any));
    setDraft(prev => ({ ...prev, ...all }));
    setIsDirty(true);
  };

  const handleDisableAll = () => {
    const none: Partial<UserPermissions> = {};
    PERMISSION_GROUPS.flatMap(g => g.items).forEach(item => (none[item.key as keyof UserPermissions] = false as any));
    setDraft(prev => ({ ...prev, ...none }));
    setIsDirty(true);
  };

  return (
    <div className="rounded-2xl border border-slate-100 overflow-hidden bg-white">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 sm:px-5 py-4 flex items-center gap-3 sm:gap-4 hover:bg-slate-50/60 transition-colors text-left"
      >
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-sm bg-primary-soft text-primary">
          {user.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-slate-900 text-sm">{user.name}</p>
          <p className="text-xs text-muted-foreground flex items-center gap-1 truncate"><Mail className="w-3 h-3 shrink-0" />{user.email}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isDirty && (
            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-warning-soft text-warning">Unsaved</span>
          )}
          <span className="hidden sm:inline-block text-xs px-2 py-1 rounded-lg font-medium bg-primary-soft text-primary">
            {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
          </span>
          {onDelete && (
            <button
               onClick={(e) => { e.stopPropagation(); onDelete(); }}
               className="p-1.5 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors"
               title="Remove Staff"
            >
               <Trash2 className="w-4 h-4" />
            </button>
          )}
          {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 bg-slate-50/40 px-4 sm:px-5 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-6 mb-5">
            {PERMISSION_GROUPS.map((group) => (
              <div key={group.group}>
                <p className="text-sm font-semibold mb-2 border-b border-slate-200 pb-1 text-primary">{group.group}</p>
                <div className="space-y-2.5 mt-2">
                  {group.items.map((item) => {
                    const val = draft[item.key as keyof UserPermissions] as boolean;
                    return (
                      <label key={item.key} className="flex items-start gap-2.5 group cursor-pointer">
                        <input
                          type="checkbox"
                          checked={val}
                          onChange={(e) => handleToggle(item.key, e.target.checked)}
                          className="mt-0.5 w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"
                        />
                        <div className="min-w-0 -mt-0.5">
                          <p className="text-sm font-medium text-slate-700 group-hover:text-slate-900 transition-colors">{item.label}</p>
                          <p className="text-xs text-muted-foreground leading-tight block mt-0.5">{item.desc}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-slate-200">
            <button
              onClick={handleEnableAll}
              className="text-xs px-3 py-1.5 rounded-lg font-medium transition-colors"
              style={{ background: "var(--success-soft)", color: "var(--success)", border: "1px solid var(--success-border)" }}
            >
              Enable All
            </button>
            <button
              onClick={handleDisableAll}
              className="text-xs px-3 py-1.5 rounded-lg font-medium transition-colors bg-red-50 text-red-600 border border-red-100"
            >
              Disable All
            </button>
            <div className="flex-1" />
            <button
              onClick={handleSave}
              disabled={!isDirty}
              className="text-xs px-4 py-2 rounded-lg font-semibold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ background: isDirty ? "var(--primary)" : "var(--muted-foreground)" }}
            >
              Save Changes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Settings() {
  const { currentUser, users, addUser, deleteUser, getUserPermissions, updateUserPermissions, updateProfile, updatePassword, factoryReset } = useAuth();
  const crud = useCrudProgress();
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isEditingSecurity, setIsEditingSecurity] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createdLogin, setCreatedLogin] = useState<StaffLoginDetails | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserType | null>(null);
  const [staffForm, setStaffForm] = useState({ name: "", email: "", role: "viewer" as UserRole });
  const [isCreating, setIsCreating] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const { categories, addCategory, deleteCategory } = useAuth();

  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean; title: string; desc: string; action: string; onConfirm: () => void;
  } | null>(null);

  const requestConfirm = (title: string, desc: string, action: string, onConfirm: () => void) => {
    setConfirmConfig({ isOpen: true, title, desc, action, onConfirm });
  };

  // Data Inventory Security State
  const [isDataInventoryUnlocked, setIsDataInventoryUnlocked] = useState(false);
  const [dataInventoryPass, setDataInventoryPass] = useState("");
  const [unlockError, setUnlockError] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [showDataUnlockModal, setShowDataUnlockModal] = useState(false);

  const handleTabClick = (tabId: SettingsTab) => {
    if (tabId === "data_inventory" && !isDataInventoryUnlocked) {
      setShowDataUnlockModal(true);
      return;
    }
    setActiveTab(tabId);
  };

  const handleUnlockDataInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError("");
    if (!currentUser?.email) return;
    
    setIsUnlocking(true);
    // Re-check the password by signing in again as the same user (the session stays the same user).
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ 
      email: currentUser.email, 
      password: dataInventoryPass 
    });
    setIsUnlocking(false);

    if (signInError || !data?.user) {
      setUnlockError("Incorrect password. Please try again.");
    } else {
      setIsDataInventoryUnlocked(true);
      setShowDataUnlockModal(false);
      setActiveTab("data_inventory");
      setDataInventoryPass("");
      toast.success("Data Inventory unlocked");
    }
  };

  // Profile Form State
  const [profileName, setProfileName] = useState(currentUser?.name || "");
  const [profileEmail, setProfileEmail] = useState(currentUser?.email || "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Security Form State
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [isSavingPass, setIsSavingPass] = useState(false);

  const nonAdminUsers = users.filter((u) => u.role !== "superadmin");
  const filteredStaff = nonAdminUsers.filter((u) =>
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleUpdateProfile = async () => {
    if (!profileName.trim() || !profileEmail.trim()) {
      toast.error("Name and email are required");
      return;
    }
    setIsSavingProfile(true);
    const opId = crud.startOperation("update", "Updating profile…");
    const { success, error } = await updateProfile(profileName.trim(), profileEmail.trim());
    setIsSavingProfile(false);
    if (success) crud.completeOperation(opId, "Profile updated");
    else { crud.failOperation(opId, error || "Failed to update"); }
  };

  const handleUpdatePassword = async () => {
    if (!newPass || !confirmPass) {
      toast.error("Please fill in the new password fields");
      return;
    }
    if (newPass !== confirmPass) {
      toast.error("New passwords do not match");
      return;
    }
    if (newPass.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setIsSavingPass(true);
    const opId = crud.startOperation("update", "Changing password…");
    const { success, error } = await updatePassword(newPass);
    setIsSavingPass(false);
    if (success) {
      crud.completeOperation(opId, "Password updated");
      setNewPass("");
      setConfirmPass("");
    } else {
      crud.failOperation(opId, error || "Failed to update");
    }
  };

  const handleCreateStaff = async () => {
    if (!staffForm.name || !staffForm.email) { toast.error("Please fill in all fields"); return; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(staffForm.email)) { toast.error("Enter a valid email"); return; }
    
    setIsCreating(true);
    const opId = crud.startOperation("create", `Creating "${staffForm.name}"…`);
    const result = await addUser(staffForm.email.trim(), staffForm.name.trim(), staffForm.role);
    setIsCreating(false);

    if (result.success) {
      crud.completeOperation(opId, `Staff "${staffForm.name}" created`);
      // Show the temporary password to the admin so they can share it with the new staff member
      if (result.tempPassword) {
        setCreatedLogin({
          name: staffForm.name.trim(),
          email: staffForm.email.trim(),
          role: staffForm.role,
          tempPassword: result.tempPassword,
        });
      }
      setIsCreateModalOpen(false);
      setStaffForm({ name: "", email: "", role: "viewer" });
    } else {
      crud.failOperation(opId, result.error || "Failed to create");
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    const target = userToDelete;
    setUserToDelete(null);
    const opId = crud.startOperation("delete", `Removing "${target.name}"…`);
    try {
      await deleteUser(target.id);
      crud.completeOperation(opId, `"${target.name}" removed`);
    } catch (err: any) {
      crud.failOperation(opId, err?.message || "Failed to remove staff");
    }
  };

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: "profile", label: "Profile" },
    { id: "appearance", label: "Appearance" },
    { id: "security", label: "Security" },
    { id: "notifications", label: "Notifications" },
    { id: "staff", label: "Staff & Access" },
    { id: "categories", label: "Categories" },
  ];
  
  if (currentUser?.role === 'superadmin') {
    tabs.push({ id: "data_inventory", label: "Data Inventory" });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="lg:sticky lg:top-14 z-20 bg-background -mx-4 px-4 sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8 pt-1 lg:pt-6 pb-4 -mt-4 sm:-mt-5 lg:-mt-8 mb-2 border-b border-border">
        <h1 className="flex items-center gap-2 text-primary">
          <SettingsIcon className="h-7 w-7 text-brand" />
          Settings
        </h1>
        <p className="text-muted-foreground text-sm mt-0.5">Manage your account, preferences, and team access</p>
      </div>

      {/* Settings layout wrapper */}
      <div className="flex flex-col md:flex-row gap-4 md:gap-6">
        
        {/* Settings menu: slim text list (vertical on desktop, scrolling row on phones) */}
        <nav
          aria-label="Settings sections"
          className="flex w-full shrink-0 flex-row overflow-x-auto border-b border-border md:w-44 md:flex-col md:overflow-visible md:border-b-0"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabClick(tab.id)}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex h-9 shrink-0 items-center whitespace-nowrap px-3 text-left text-[13px] transition-colors md:w-full ${isActive ? "bg-primary-soft font-semibold text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute bg-primary transition-opacity inset-x-0 bottom-0 h-[3px] md:inset-x-auto md:inset-y-0 md:left-0 md:h-auto md:w-[3px] ${isActive ? "opacity-100" : "opacity-0"}`}
                />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Tab content area */}
        <div className="flex-1 min-w-0 space-y-5">

        {/* Appearance Tab */}
        {activeTab === "appearance" && <AppearanceSettings />}

        {/* Profile Tab */}
        {activeTab === "profile" && (
          <Card className="rounded-2xl border-slate-100 shadow-sm">
            <CardHeader className="pb-4 flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-primary-soft">
                  <User className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-base">Profile Information</CardTitle>
                  <CardDescription className="mt-0.5">Update your account details</CardDescription>
                </div>
              </div>
              <Button
                variant={isEditingProfile ? "default" : "outline"}
                className={`rounded-xl h-9 px-4 text-sm ${isEditingProfile ? "bg-slate-100 text-slate-800 hover:bg-slate-200" : ""}`}
                onClick={() => setIsEditingProfile(!isEditingProfile)}
              >
                {isEditingProfile ? "Cancel Edit" : "Edit Profile"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="p-name">Full Name</Label>
                  <Input id="p-name" value={profileName} onChange={(e) => setProfileName(e.target.value)} disabled={!isEditingProfile} className="rounded-xl disabled:bg-slate-50/50" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-email">Email Address</Label>
                  <Input id="p-email" type="email" value={profileEmail} onChange={(e) => setProfileEmail(e.target.value)} disabled={!isEditingProfile} className="rounded-xl disabled:bg-slate-50/50" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-role">Role</Label>
                <Input
                  id="p-role"
                  disabled
                  value={currentUser?.role.charAt(0).toUpperCase() + (currentUser?.role.slice(1) || "")}
                  className="rounded-xl bg-slate-50 text-muted-foreground"
                />
              </div>
              {isEditingProfile && (
                <div className="flex justify-end pt-2 border-t border-slate-50 mt-4">
                  <Button
                    disabled={isSavingProfile}
                    className="rounded-xl text-white px-6"
                    style={{ background: "var(--primary)" }}
                    onClick={() => {
                      requestConfirm("Update Profile", "Are you sure you want to permanently save changes to your profile name and email address?", "Save Profile", async () => {
                        await handleUpdateProfile();
                        setIsEditingProfile(false);
                      });
                    }}
                  >
                    {isSavingProfile ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Security Tab */}
        {activeTab === "security" && (
          <Card className="rounded-2xl border-slate-100 shadow-sm">
            <CardHeader className="pb-4 flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                  <Shield className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <CardTitle className="text-base">Security Settings</CardTitle>
                  <CardDescription className="mt-0.5">Manage your password and security preferences</CardDescription>
                </div>
              </div>
              <Button
                variant={isEditingSecurity ? "default" : "outline"}
                className={`rounded-xl h-9 px-4 text-sm ${isEditingSecurity ? "bg-slate-100 text-slate-800 hover:bg-slate-200" : ""}`}
                onClick={() => {
                  setIsEditingSecurity(!isEditingSecurity);
                  setNewPass(""); setConfirmPass("");
                }}
              >
                {isEditingSecurity ? "Cancel Edit" : "Change Password"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="new-pass">New Password</Label>
                  <Input id="new-pass" type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} disabled={!isEditingSecurity} placeholder={isEditingSecurity ? "••••••••" : "Protected"} className="rounded-xl disabled:bg-slate-50/50" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-pass">Confirm Password</Label>
                  <Input id="confirm-pass" type="password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} disabled={!isEditingSecurity} placeholder={isEditingSecurity ? "••••••••" : "Protected"} className="rounded-xl disabled:bg-slate-50/50" />
                </div>
              </div>
              {isEditingSecurity && (
                <div className="flex justify-end pt-2 border-t border-slate-50 mt-4">
                  <Button 
                    disabled={isSavingPass} 
                    className="rounded-xl text-white px-6" 
                    style={{ background: "var(--primary)" }}
                    onClick={() => {
                      requestConfirm("Update Password", "Are you sure you want to change your password? Doing so might require you to login again.", "Change Password", async () => {
                        await handleUpdatePassword();
                        setIsEditingSecurity(false);
                      });
                    }}
                  >
                    {isSavingPass ? "Updating..." : "Update Password"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Notifications Tab */}
        {activeTab === "notifications" && (
          <Card className="rounded-2xl border-slate-100 shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                  <Bell className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <CardTitle className="text-base">Notification Preferences</CardTitle>
                  <CardDescription className="mt-0.5">Control which alerts you receive</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-background">
                  <Bell className="h-7 w-7 text-primary" />
                </div>
                <h3 className="font-semibold text-slate-800 mb-1">Coming Soon</h3>
                <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                  Notification preferences including low stock alerts, email summaries, and adjustment alerts are currently in development.
                </p>
                <span className="inline-block mt-4 text-xs px-3 py-1.5 rounded-full font-medium bg-background text-primary">
                  Planned for next release
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Staff & Access Tab */}
        {activeTab === "staff" && (
          <div className="space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="font-semibold text-primary">Staff Members</h3>
                <p className="text-sm text-muted-foreground">{nonAdminUsers.length} non-admin staff · manage access</p>
              </div>
              <Button
                onClick={() => setIsCreateModalOpen(true)}
                className="rounded-xl text-white gap-2"
                style={{ background: "var(--primary)" }}
              >
                <UserPlus className="w-4 h-4" />Add Staff
              </Button>
            </div>

            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or email…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 rounded-xl bg-white border-slate-200"
              />
            </div>

            {/* Superadmin list */}
            <Card className="rounded-2xl border-slate-100 shadow-sm">
              <CardContent className="p-0">
                <div className="divide-y divide-slate-100">
                  {users.filter((u) => u.role === "superadmin").map((u) => (
                    <div key={u.id} className="px-4 sm:px-5 py-3.5 flex items-center gap-3 sm:gap-4">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-bold text-sm bg-primary text-white">
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{u.name}</p>
                          {u.id === currentUser?.id && <span className="text-xs px-1.5 py-0.5 rounded-md bg-brand-soft text-success">You</span>}
                        </div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1 truncate"><Mail className="w-3 h-3 shrink-0" />{u.email}</p>
                      </div>
                      <span className="text-xs px-2.5 py-1 rounded-lg font-semibold shrink-0 bg-primary text-white">Superadmin</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Non-admin staff permissions */}
            <div className="space-y-3">
              {filteredStaff.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground bg-white rounded-2xl border border-slate-100">
                  <Users className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p>{searchQuery ? `No staff matching "${searchQuery}"` : "No non-admin staff members found"}</p>
                </div>
              ) : (
                filteredStaff.map((user) => {
                  const perms = getUserPermissions(user.id);
                  return (
                    <div key={user.id} className="relative">
                      <StaffPermissionsPanel
                        user={user}
                        permissions={perms}
                        onSave={(updates) => {
                          updateUserPermissions(user.id, updates);
                          toast.success(`Permissions saved for ${user.name}`);
                        }}
                        onDelete={() => setUserToDelete(user)}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Categories Tab */}
        {activeTab === "categories" && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-primary">Product Categories</h3>
                <p className="text-sm text-muted-foreground">Manage your organization's product groupings</p>
              </div>
            </div>

            <Card className="rounded-2xl border-slate-100 shadow-sm overflow-hidden">
              <CardHeader className="pb-4 bg-slate-50/50 border-b border-slate-100">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative flex-1">
                    <Grid2X2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                      placeholder="New category name..." 
                      className="pl-9 rounded-xl bg-white"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (newCategoryName.trim()) {
                            addCategory(newCategoryName);
                            setNewCategoryName("");
                            toast.success(`Category "${newCategoryName}" added`);
                          }
                        }
                      }}
                    />
                  </div>
                  <Button 
                    className="rounded-xl text-white gap-2"
                    style={{ background: "var(--primary)" }}
                    onClick={() => {
                      if (newCategoryName.trim()) {
                        const opId = crud.startOperation("create", `Adding category "${newCategoryName.trim()}"…`);
                        addCategory(newCategoryName);
                        setNewCategoryName("");
                        crud.completeOperation(opId, `Category added`);
                      } else {
                        toast.error("Please enter a category name");
                      }
                    }}
                  >
                    <PlusCircle className="w-4 h-4" /> Add Category
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-slate-100">
                  {categories.length === 0 ? (
                    <div className="py-12 text-center text-muted-foreground">
                      <Grid2X2 className="w-10 h-10 mx-auto mb-2 opacity-10" />
                      <p>No categories defined yet</p>
                    </div>
                  ) : (
                    categories.map((cat) => (
                      <div key={cat} className="px-5 py-3.5 flex items-center justify-between hover:bg-slate-50/80 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-primary">
                            <Grid2X2 className="w-4 h-4" />
                          </div>
                          <span className="font-medium text-slate-700">{cat}</span>
                        </div>
                        <button
                          onClick={() => {
                            requestConfirm(
                              "Delete Category",
                              `Are you sure you want to delete "${cat}"? This will not affect existing products but will remove it from the selection list.`,
                              "Delete",
                              () => {
                                const opId = crud.startOperation("delete", `Removing "${cat}"…`);
                                deleteCategory(cat);
                                crud.completeOperation(opId, `Category removed`);
                              }
                            );
                          }}
                          className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 transition-all"
                          title="Remove category"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Data Inventory Tab */}
        {activeTab === "data_inventory" && currentUser?.role === 'superadmin' && isDataInventoryUnlocked && (
          <div className="space-y-5">
            <Card className="rounded-2xl border-red-200 shadow-sm bg-red-50/30 overflow-hidden">
              <div className="h-1 bg-red-500 w-full" />
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                  </div>
                  <div>
                    <CardTitle className="text-base text-red-700">Danger Zone: Database Reset</CardTitle>
                    <CardDescription className="mt-0.5 text-red-600/80">Permanent and irreversible actions</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-white rounded-xl border border-red-100">
                  <p className="font-semibold text-slate-800 mb-1">Erase active inventory database</p>
                  <p className="text-sm text-muted-foreground mb-4">
                    This will permanently empty all Products, Customers, Suppliers, Transactions, and Audit Logs from the cloud database and your local browser. User accounts and login credentials will be retained so you can log back in.
                  </p>
                  <Button
                    variant="destructive"
                    className="rounded-xl w-full sm:w-auto"
                    onClick={() => {
                      requestConfirm(
                        "Absolute Final Warning",
                        "Are you absolutely certain? This will wipe the active Supabase transactional tables. This cannot be undone.",
                        "Yes, Wipe Database",
                        async () => {
                          const opId = crud.startOperation("delete", "Wiping database…");
                          const { success, error } = await factoryReset();
                          if (success) {
                            crud.completeOperation(opId, "Database wiped");
                          } else {
                            crud.failOperation(opId, "Wipe failed: " + error);
                          }
                        }
                      );
                    }}
                  >
                    <Trash2 className="w-4 h-4 mr-2" /> Delete Inventory Data
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
        </div>
      </div>

      {/* Login details for the staff member just created */}
      <StaffLoginDetailsDialog details={createdLogin} onClose={() => setCreatedLogin(null)} />

      {/* Create Staff Modal */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Create Staff Member</DialogTitle>
            <DialogDescription>Add a new user and configure their default access level</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <Label htmlFor="sm-name">Full Name</Label>
              <Input id="sm-name" placeholder="Jane Doe" value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} className="rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sm-email">Email Address</Label>
              <Input id="sm-email" type="email" placeholder="jane@company.com" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} className="rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label>Default Role</Label>
              <Select value={staffForm.role} onValueChange={(v: UserRole) => setStaffForm({ ...staffForm, role: v })}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="manager">Manager — broad access</SelectItem>
                  <SelectItem value="clerk">Clerk — inventory operations</SelectItem>
                  <SelectItem value="viewer">Viewer — read-only access</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">You can fine-tune individual permissions after creation in the Staff & Access tab.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setIsCreateModalOpen(false)}>Cancel</Button>
            <Button disabled={isCreating} className="rounded-xl text-white bg-primary" onClick={handleCreateStaff}>
              {isCreating ? "Creating..." : "Create Staff"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={!!userToDelete} onOpenChange={() => setUserToDelete(null)}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />Remove Staff Member
            </DialogTitle>
            <DialogDescription>
              Remove <span className="font-semibold text-slate-900">{userToDelete?.name}</span>? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setUserToDelete(null)}>Cancel</Button>
            <Button variant="destructive" className="rounded-xl" onClick={handleDeleteUser}>Remove</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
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

      {/* Data Inventory Password Challenge */}
      <Dialog open={showDataUnlockModal} onOpenChange={setShowDataUnlockModal}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              <Shield className="h-5 w-5 text-amber-500" /> Security Verification
            </DialogTitle>
            <DialogDescription>
              Please enter your Master Admin password to safely access the Data Inventory settings.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUnlockDataInventory} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="unlock-pass">Password</Label>
              <Input
                id="unlock-pass"
                type="password"
                autoFocus
                placeholder="••••••••"
                value={dataInventoryPass}
                onChange={(e) => { setDataInventoryPass(e.target.value); setUnlockError(""); }}
                className="rounded-xl"
              />
            </div>
            {unlockError && <p className="text-sm text-red-600">{unlockError}</p>}
            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" className="rounded-xl" onClick={() => { setShowDataUnlockModal(false); setDataInventoryPass(""); setUnlockError(""); }}>Cancel</Button>
              <Button type="submit" disabled={isUnlocking} className="rounded-xl text-white bg-primary">
                {isUnlocking ? "Verifying..." : "Unlock Access"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
