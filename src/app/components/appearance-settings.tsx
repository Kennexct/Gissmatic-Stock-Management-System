import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { THEMES, ThemeId, useTheme } from "../../lib/theme";
import { cn } from "../../lib/utils";

/** Small fixed-color sketch of each theme, so the choice is visible before picking it. */
const PREVIEW: Record<ThemeId, { side: string; sideItem: string; page: string; bar: string; action: string }> = {
  classic: { side: "#0a1565", sideItem: "#16c60c", page: "#f0f5ff", bar: "#f0f5ff", action: "#0a1565" },
  sap: { side: "#ffffff", sideItem: "#e3f0ff", page: "#f5f6f7", bar: "#ffffff", action: "#0064d9" },
};

function ThemePreview({ id }: { id: ThemeId }) {
  const c = PREVIEW[id];
  return (
    <div className="flex h-20 w-full overflow-hidden rounded-md border border-border" aria-hidden="true">
      <div className="flex w-1/4 flex-col gap-1 border-r border-black/5 p-1.5" style={{ background: c.side }}>
        <span className="h-2 rounded-sm" style={{ background: c.sideItem }} />
        <span className="h-1.5 w-3/4 rounded-sm bg-current opacity-20" style={{ color: id === "classic" ? "#fff" : "#131e29" }} />
        <span className="h-1.5 w-2/3 rounded-sm bg-current opacity-20" style={{ color: id === "classic" ? "#fff" : "#131e29" }} />
      </div>
      <div className="flex flex-1 flex-col" style={{ background: c.page }}>
        <div className="flex h-4 items-center justify-end border-b border-black/5 px-1.5" style={{ background: c.bar }}>
          <span className="h-2 w-6 rounded-sm" style={{ background: c.action }} />
        </div>
        <div className="grid flex-1 grid-cols-2 gap-1 p-1.5">
          <span className="rounded-sm bg-white shadow-[0_0_1px_rgb(0_0_0/0.3)]" />
          <span className="rounded-sm bg-white shadow-[0_0_1px_rgb(0_0_0/0.3)]" />
        </div>
      </div>
    </div>
  );
}

/** Settings → Appearance: the same per-device theme choice as the palette menu in the top bar. */
export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  return (
    <Card className="rounded-2xl border-slate-100 shadow-sm">
      <CardHeader className="pb-4">
        <CardTitle className="text-base">Theme</CardTitle>
        <CardDescription className="mt-0.5">
          Choose how the app looks on this device. Each person can pick their own, also from the palette button in the top bar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {THEMES.map((t) => {
            const selected = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTheme(t.id)}
                className={cn(
                  "flex flex-col gap-3 rounded-xl border-2 bg-card p-3 text-left transition-colors",
                  selected ? "border-primary" : "border-border hover:border-primary-border"
                )}
              >
                <ThemePreview id={t.id} />
                <span className="flex items-start gap-2">
                  <span
                    className={cn(
                      "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
                      selected ? "border-primary" : "border-slate-400"
                    )}
                    aria-hidden="true"
                  >
                    {selected && <span className="h-2 w-2 rounded-full bg-primary" />}
                  </span>
                  <span className="flex flex-col">
                    <span className="text-sm font-semibold text-foreground">{t.label}</span>
                    <span className="text-xs text-muted-foreground">{t.description}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
