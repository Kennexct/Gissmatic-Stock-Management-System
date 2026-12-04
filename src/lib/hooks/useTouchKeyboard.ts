import { useEffect } from "react";

/**
 * True on touch-first devices (tablets, phones), where focusing a field opens
 * the on-screen keyboard. Desktops and laptops with a mouse report a fine pointer.
 */
export function isCoarsePointer(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(pointer: coarse)").matches;
}

const KEYBOARD_ANIMATION_MS = 320;

/**
 * Keeps forms usable while the on-screen keyboard is open.
 *
 * - Mirrors window.visualViewport (the part of the screen the keyboard does not
 *   cover) into the CSS vars --vv-top and --vv-height, which dialogs use to
 *   centre themselves and cap their height to the visible area.
 * - On touch devices, scrolls a focused field inside a dialog into view once the
 *   keyboard has finished sliding in.
 */
export function useTouchKeyboard(): void {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;

    const sync = () => {
      if (!vv) return;
      root.style.setProperty("--vv-top", `${vv.offsetTop}px`);
      root.style.setProperty("--vv-height", `${vv.height}px`);
    };
    sync();
    vv?.addEventListener("resize", sync);
    vv?.addEventListener("scroll", sync);

    let timer: number | undefined;
    const onFocusIn = (e: FocusEvent) => {
      if (!isCoarsePointer()) return;
      const el = e.target as HTMLElement | null;
      if (!el || !el.matches("input, textarea, select, [contenteditable='true']")) return;
      if (!el.closest("[role='dialog'], [role='alertdialog']")) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (document.activeElement === el) el.scrollIntoView({ block: "center", behavior: "smooth" });
      }, KEYBOARD_ANIMATION_MS);
    };
    document.addEventListener("focusin", onFocusIn);

    return () => {
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      document.removeEventListener("focusin", onFocusIn);
      window.clearTimeout(timer);
      root.style.removeProperty("--vv-top");
      root.style.removeProperty("--vv-height");
    };
  }, []);
}
