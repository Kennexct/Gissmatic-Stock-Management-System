import React, { useState, useEffect, useCallback, createContext, useContext, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";

// ─── Types ─────────────────────────────────────────────────────────
type CrudAction = "create" | "update" | "delete" | "sync" | "freeze" | "release" | "stock-in" | "stock-out";
type CrudStatus = "progress" | "success" | "error";

interface CrudOperation {
  id: string;
  action: CrudAction;
  label: string;
  status: CrudStatus;
  detail?: string;
}

interface CrudProgressContextType {
  /** Start a CRUD operation. Returns an ID to later resolve it. */
  startOperation: (action: CrudAction, label: string) => string;
  /** Mark an operation as successful */
  completeOperation: (id: string, detail?: string) => void;
  /** Mark an operation as failed */
  failOperation: (id: string, detail?: string) => void;
  /** Wrap an async fn with automatic start → complete / fail */
  withProgress: <T>(action: CrudAction, label: string, fn: () => Promise<T>) => Promise<T>;
}

const CrudProgressContext = createContext<CrudProgressContextType | null>(null);

export function useCrudProgress() {
  const ctx = useContext(CrudProgressContext);
  if (!ctx) throw new Error("useCrudProgress must be used within CrudProgressProvider");
  return ctx;
}

// ─── Toast ─────────────────────────────────────────────────────────
// A plain status toast: a spinner while the write is in flight, then a
// check or a cross. Motion is limited to the enter/exit slide; nothing
// loops except the spinner, which stops as soon as the operation settles.
function CrudToast({ op, onDone }: { op: CrudOperation; onDone: () => void }) {
  useEffect(() => {
    if (op.status === "success" || op.status === "error") {
      const t = setTimeout(onDone, op.status === "error" ? 4000 : 1800);
      return () => clearTimeout(t);
    }
  }, [op.status, onDone]);

  const text =
    op.status === "progress" ? op.label
    : op.status === "success" ? (op.detail || `${op.label} — done`)
    : (op.detail || `${op.label} — failed`);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      role={op.status === "error" ? "alert" : "status"}
      className="flex items-center gap-3 rounded-xl border bg-white px-4 py-3 shadow-md"
      style={{
        borderColor: op.status === "error" ? "var(--danger-border)" : "var(--border-subtle)",
        minWidth: 260,
        maxWidth: 380,
      }}
    >
      <div className="shrink-0">
        {op.status === "progress" && <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />}
        {op.status === "success" && <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />}
        {op.status === "error" && <XCircle className="h-5 w-5 text-red-600" aria-hidden="true" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900">{text}</p>
        {op.status === "progress" && <p className="text-xs text-muted-foreground">Saving to database…</p>}
      </div>
    </motion.div>
  );
}

// ─── Provider ───────────────────────────────────────────────────────
export function CrudProgressProvider({ children }: { children: React.ReactNode }) {
  const [operations, setOperations] = useState<CrudOperation[]>([]);
  const idCounter = useRef(0);

  const startOperation = useCallback((action: CrudAction, label: string): string => {
    const id = `crud_${Date.now()}_${idCounter.current++}`;
    setOperations((prev) => [...prev, { id, action, label, status: "progress" }]);
    return id;
  }, []);

  const completeOperation = useCallback((id: string, detail?: string) => {
    setOperations((prev) =>
      prev.map((op) => (op.id === id ? { ...op, status: "success" as CrudStatus, detail } : op))
    );
  }, []);

  const failOperation = useCallback((id: string, detail?: string) => {
    setOperations((prev) =>
      prev.map((op) => (op.id === id ? { ...op, status: "error" as CrudStatus, detail } : op))
    );
  }, []);

  const removeOperation = useCallback((id: string) => {
    setOperations((prev) => prev.filter((op) => op.id !== id));
  }, []);

  const withProgress = useCallback(
    async <T,>(action: CrudAction, label: string, fn: () => Promise<T>): Promise<T> => {
      const id = startOperation(action, label);
      try {
        const result = await fn();
        completeOperation(id, `${label} — done`);
        return result;
      } catch (err: any) {
        failOperation(id, err?.message || "Operation failed");
        throw err;
      }
    },
    [startOperation, completeOperation, failOperation]
  );

  return (
    <CrudProgressContext.Provider value={{ startOperation, completeOperation, failOperation, withProgress }}>
      {children}

      {/* Toast Stack — fixed bottom-right, above FAB */}
      <div
        className="fixed z-[100] flex flex-col-reverse gap-2 pointer-events-none"
        aria-live="polite"
        style={{ bottom: 100, right: 20, maxWidth: 400 }}
      >
        <AnimatePresence mode="popLayout">
          {operations.map((op) => (
            <div key={op.id} className="pointer-events-auto">
              <CrudToast op={op} onDone={() => removeOperation(op.id)} />
            </div>
          ))}
        </AnimatePresence>
      </div>
    </CrudProgressContext.Provider>
  );
}
