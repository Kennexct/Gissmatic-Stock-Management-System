import React, { useEffect, useState } from "react";
import { Check, Copy } from "./icons";
import { Button } from "./ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "./ui/dialog";
import { toast } from "sonner";

/** Production address staff sign in at, shared in the copied message. */
export const LOGIN_URL = "https://gissmatic.vercel.app";

export interface StaffLoginDetails {
  name: string;
  email: string;
  role: string;
  tempPassword: string;
}

/** The message an admin pastes into WhatsApp, email or chat for the new staff member. */
export function formatLoginDetails(d: StaffLoginDetails, loginUrl: string): string {
  return [
    `Hi ${d.name}, your Inventory account at Gissmatic is ready.`,
    `Login: ${loginUrl}`,
    `Email: ${d.email}`,
    `Temporary password: ${d.tempPassword}`,
    `You'll be asked to set a new password when you first sign in.`,
  ].join("\n");
}

/** Clipboard API where allowed, hidden-textarea fallback for older or non-secure browsers. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

type CopiedKey = "all" | "password" | null;

export function StaffLoginDetailsDialog({
  details,
  onClose,
}: {
  details: StaffLoginDetails | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState<CopiedKey>(null);
  const loginUrl = LOGIN_URL;

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const handleCopy = async (key: Exclude<CopiedKey, null>) => {
    if (!details) return;
    const text = key === "all" ? formatLoginDetails(details, loginUrl) : details.tempPassword;
    const ok = await copyText(text);
    if (ok) {
      setCopied(key);
      toast.success(key === "all" ? "Login details copied" : "Password copied");
    } else {
      toast.error("Couldn't copy. Select the text and copy it manually.");
    }
  };

  const rows: { label: string; value: string; capitalize?: boolean }[] = details
    ? [
        { label: "Login", value: loginUrl },
        { label: "Email", value: details.email },
        { label: "Role", value: details.role, capitalize: true },
      ]
    : [];

  return (
    <Dialog open={!!details} onOpenChange={(open) => { if (!open) { setCopied(null); onClose(); } }}>
      <DialogContent
        className="max-w-md rounded-2xl"
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Staff created</DialogTitle>
          <DialogDescription>
            Share these login details with {details?.name}. The temporary password is shown only once.
          </DialogDescription>
        </DialogHeader>

        {details && (
          <div className="space-y-3 py-2">
            <dl className="rounded-xl border border-border divide-y divide-border text-sm">
              {rows.map((r) => (
                <div key={r.label} className="flex items-center gap-3 px-3 py-2">
                  <dt className="w-20 shrink-0 text-muted-foreground">{r.label}</dt>
                  <dd className={`min-w-0 break-all${r.capitalize ? " capitalize" : ""}`}>{r.value}</dd>
                </div>
              ))}
              <div className="flex items-center gap-3 px-3 py-2">
                <dt className="w-20 shrink-0 text-muted-foreground">Password</dt>
                <dd className="min-w-0 flex-1 break-all font-mono select-all">{details.tempPassword}</dd>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  aria-label="Copy temporary password"
                  title="Copy password"
                  onClick={() => handleCopy("password")}
                >
                  {copied === "password" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </dl>
            <p className="text-xs text-muted-foreground">
              They will be asked to set a new password when they first sign in. Share it privately, not in a group chat.
            </p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" className="rounded-xl" onClick={() => { setCopied(null); onClose(); }}>
            Done
          </Button>
          <Button className="rounded-xl text-white bg-primary" onClick={() => handleCopy("all")}>
            {copied === "all" ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
            {copied === "all" ? "Copied" : "Copy login details"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
