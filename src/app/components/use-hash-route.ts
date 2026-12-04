import { useEffect, useState } from "react";

// Admin pages live under #admin/<page>?<params>, e.g. #admin/inventory?status=out.
// Keeping the page in the URL makes Back/Forward, refresh and shared links work.
export const ADMIN_PREFIX = "#admin";

export interface AdminRoute {
  isAdmin: boolean;
  page: string | null;
  params: URLSearchParams;
}

export function parseHash(hash: string): AdminRoute {
  if (hash !== ADMIN_PREFIX && !hash.startsWith(ADMIN_PREFIX + "/") && !hash.startsWith(ADMIN_PREFIX + "?")) {
    return { isAdmin: false, page: null, params: new URLSearchParams() };
  }
  const rest = hash.slice(ADMIN_PREFIX.length).replace(/^\//, "");
  const [path, query = ""] = rest.split("?");
  return { isAdmin: true, page: path || null, params: new URLSearchParams(query) };
}

export function adminHref(page: string, params?: Record<string, string | undefined>): string {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => { if (v) qs.set(k, v); });
  const query = qs.toString();
  return `${ADMIN_PREFIX}/${page}${query ? `?${query}` : ""}`;
}

export function navigateTo(page: string, params?: Record<string, string | undefined>) {
  const next = adminHref(page, params);
  if (window.location.hash !== next) window.location.hash = next;
}

/** Replace the current params without adding a history entry (filters, search text). */
export function replaceParams(params: Record<string, string | undefined>) {
  const { page } = parseHash(window.location.hash);
  const next = adminHref(page || "dashboard", params);
  if (window.location.hash !== next) {
    history.replaceState(null, "", next);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
}

export function useHashRoute(): AdminRoute {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return parseHash(hash);
}
