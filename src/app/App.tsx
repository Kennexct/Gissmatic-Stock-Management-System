import React, { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./components/auth-context";
import { GlobalActionsProvider } from "./components/global-actions";
import { CrudProgressProvider } from "./components/crud-progress";
import { Login } from "./components/login";
import { Sidebar } from "./components/sidebar";
import { Dashboard } from "./components/dashboard";
import { Inventory } from "./components/inventory-revamped";
import { Settings } from "./components/settings";
import { Suppliers } from "./components/suppliers";
import { Reports } from "./components/reports";
import { Customers } from "./components/customers";
import { Toaster } from "sonner";
import { AlertTriangle } from "./components/icons";
import { LandingPage } from "./public/LandingPage";
import { MotionConfig } from "motion/react";
import { TopBar } from "./components/top-bar";
import { useHashRoute, navigateTo, AdminRoute } from "./components/use-hash-route";
import { applyTheme, getStoredTheme, useActiveTheme } from "../lib/theme";
import { useTouchKeyboard } from "../lib/hooks/useTouchKeyboard";

// ── Error Boundary ──────────────────────────────────────────────────
// Catches runtime errors in any child component and shows a recovery UI
// instead of crashing the entire application to a white screen.
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Application Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-background">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center bg-danger-soft">
              <AlertTriangle className="w-6 h-6 text-red-600" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-semibold text-primary">Something went wrong</h2>
            <p className="text-muted-foreground text-sm">
              An unexpected error occurred. Please reload the page to continue.
            </p>
            {this.state.error && (
              <details className="text-left">
                <summary className="text-xs text-muted-foreground cursor-pointer hover:text-slate-600">Technical details</summary>
                <pre className="mt-2 p-3 bg-slate-50 rounded-xl text-xs text-red-600 overflow-auto max-h-32">
                  {this.state.error.message}
                </pre>
              </details>
            )}
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-xl text-white font-semibold transition-all"
              style={{ background: "var(--primary)" }}
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function AppContent({ route }: { route: AdminRoute }) {
  const { currentUser, getUserPermissions, authReady } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarMinimized, setIsSidebarMinimized] = useState(() => localStorage.getItem("sidebar-minimized") === "1");

  const toggleMinimized = () => {
    setIsSidebarMinimized((v) => {
      localStorage.setItem("sidebar-minimized", v ? "0" : "1");
      return !v;
    });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3" role="status">
          <div className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-primary animate-spin" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Checking your session…</p>
        </div>
      </div>
    );
  }
  if (!currentUser) return <Login />;

  const isSuperAdmin = currentUser.role === "superadmin";
  const perms = getUserPermissions(currentUser.id);

  // Build allowed pages from permissions
  const allowedPages = new Set<string>();
  if (isSuperAdmin || perms.canAccessDashboard) allowedPages.add("dashboard");
  if (isSuperAdmin || perms.canViewInventory) allowedPages.add("inventory");
  if (isSuperAdmin || perms.canViewCustomers) allowedPages.add("customers");
  if (isSuperAdmin || perms.canViewSuppliers) allowedPages.add("suppliers");
  if (isSuperAdmin || perms.canViewReports) allowedPages.add("reports");
  if (isSuperAdmin) allowedPages.add("settings");

  // Default to first allowed page
  const firstAllowed = Array.from(allowedPages)[0] || "inventory";
  const activePage = route.page && allowedPages.has(route.page) ? route.page : firstAllowed;

  const renderPage = () => {
    switch (activePage) {
      case "dashboard": return <Dashboard onNavigate={navigateTo} />;
      case "inventory": return <Inventory routeParams={route.params} />;
      case "customers": return <Customers />;
      case "suppliers": return <Suppliers />;
      case "reports": return <Reports />;
      case "settings": return <Settings />;
      default: return <Dashboard onNavigate={navigateTo} />;
    }
  };

  return (
    <GlobalActionsProvider>
      <div className="min-h-screen flex bg-background">
        <Sidebar
          currentPage={activePage}
          onNavigate={(page) => navigateTo(page)}
          isOpen={isSidebarOpen}
          onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
          isMinimized={isSidebarMinimized}
          onToggleMinimize={toggleMinimized}
        />
        <main className="flex-1 min-w-0 min-h-screen max-w-full flex flex-col">
          <TopBar
            pageTitle={PAGE_TITLES[activePage] || ""}
            onOpenMenu={() => setIsSidebarOpen(true)}
            isMenuOpen={isSidebarOpen}
            allowedPages={Array.from(allowedPages)}
          />
          <div className="p-4 sm:p-5 lg:p-8 w-full max-w-7xl mx-auto flex-1">
            {renderPage()}
          </div>
        </main>
      </div>
    </GlobalActionsProvider>
  );
}

const PAGE_TITLES: Record<string, string> = {
  dashboard: "Dashboard", inventory: "Inventory", customers: "Customers",
  suppliers: "Suppliers", reports: "Reports", settings: "Settings",
};

export default function App() {
  const route = useHashRoute();
  useTouchKeyboard();

  // The chosen theme styles the admin app only; the public landing page keeps the brand look.
  useEffect(() => {
    applyTheme(route.isAdmin ? getStoredTheme() : "classic", false);
  }, [route.isAdmin]);
  // Enterprise theme: SAP Fiori moves with quick fades only, so JS motion drops its slides and springs.
  const activeTheme = useActiveTheme();
  const reducedMotion = activeTheme === "sap" ? "always" : "user";

  if (!route.isAdmin) {
    return (
      <MotionConfig reducedMotion="user">
        <LandingPage />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion={reducedMotion}>
      <ErrorBoundary>
        <CrudProgressProvider>
          <AuthProvider>
            <AppContent route={route} />
            <Toaster position="bottom-right" richColors closeButton />
          </AuthProvider>
        </CrudProgressProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
