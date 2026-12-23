"use client";

import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";

export type ThemeId = "light" | "midnight" | "forest";

export interface ThemeOption {
  id: ThemeId;
  label: string;
  shortLabel: string;
  swatch: string;
  ring: string;
  description: string;
}

export const THEMES: ThemeOption[] = [
  {
    id: "light",
    label: "Daylight",
    shortLabel: "Light",
    swatch: "#4f46e5",
    ring: "#c7d2fe",
    description: "Crisp slate & indigo",
  },
  {
    id: "midnight",
    label: "Midnight",
    shortLabel: "Dark",
    swatch: "#0f172a",
    ring: "#6366f1",
    description: "Deep command center",
  },
  {
    id: "forest",
    label: "Forest Quad",
    shortLabel: "Forest",
    swatch: "#0f766e",
    ring: "#99f6e4",
    description: "Warm ivory & emerald",
  },
];

const STORAGE_KEY = "campus360-theme";
const VALID_THEMES = new Set<ThemeId>(["light", "midnight", "forest"]);
const listeners = new Set<() => void>();

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  setTheme: () => {},
});

function readTheme(): ThemeId {
  if (typeof document === "undefined") return "light";
  const attr = document.documentElement.getAttribute("data-theme") as ThemeId | null;
  if (attr && VALID_THEMES.has(attr)) return attr;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    if (saved && VALID_THEMES.has(saved)) return saved;
  } catch {
    /* ignore storage errors */
  }
  return "light";
}

function subscribeTheme(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      applyThemeDom(readTheme());
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function applyThemeDom(next: ThemeId) {
  document.documentElement.setAttribute("data-theme", next);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", next === "midnight" ? "#070b14" : next === "forest" ? "#0f766e" : "#4f46e5");
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore<ThemeId>(subscribeTheme, readTheme, () => "light");

  const setTheme = useCallback((next: ThemeId) => {
    applyThemeDom(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore storage errors */
    }
    listeners.forEach((cb) => cb());
  }, []);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/** Compact segmented theme switcher usable in headers, landing, and login. */
export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Choose theme"
      className="inline-flex items-center gap-0.5 rounded-full border border-line bg-surface-muted p-0.5"
    >
      {THEMES.map((t) => {
        const active = theme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setTheme(t.id)}
            title={`${t.label} — ${t.description}`}
            aria-label={`${t.label} theme`}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all ${
              active
                ? "bg-surface text-ink shadow-xs ring-1 ring-line"
                : "text-ink-subtle hover:text-ink"
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full ring-2"
              style={{
                background: t.swatch,
                boxShadow: `0 0 0 2px ${active ? t.ring : "transparent"}`,
              }}
              aria-hidden
            />
            {!compact && <span className="hidden sm:inline">{t.shortLabel}</span>}
          </button>
        );
      })}
    </div>
  );
}
