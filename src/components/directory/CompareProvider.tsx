"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Scale, X } from "lucide-react";
import type { InstallerRecord } from "@/types/installer";

export const MAX_COMPARE = 3;
const STORAGE_KEY = "evic_compare_list_v2";
const LEGACY_SESSION_KEY = "evic_compare_list_v1";

interface CompareContextValue {
  items: InstallerRecord[];
  hydrated: boolean;
  compareHref: string;
  isSelected: (id: string) => boolean;
  toggleInstaller: (installer: InstallerRecord) => void;
  addInstaller: (installer: InstallerRecord) => boolean;
  replaceInstaller: (index: number, installer: InstallerRecord) => void;
  setInstallers: (next: InstallerRecord[]) => void;
  removeInstaller: (id: string) => void;
  clearAll: () => void;
  showToast: (message: string) => void;
}

const CompareContext = React.createContext<CompareContextValue | null>(null);

export function useCompare(): CompareContextValue {
  const ctx = React.useContext(CompareContext);
  if (!ctx) {
    throw new Error("useCompare must be used within CompareProvider");
  }
  return ctx;
}

export function buildCompareHref(items: InstallerRecord[]): string {
  if (items.length === 0) return "/compare";
  const slugs = items.map((item) => encodeURIComponent(item.slug)).join(",");
  return `/compare?installers=${slugs}`;
}

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [items, setItems] = React.useState<InstallerRecord[]>([]);
  const [hydrated, setHydrated] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const toastTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    try {
      const saved =
        localStorage.getItem(STORAGE_KEY) ??
        sessionStorage.getItem(LEGACY_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as InstallerRecord[];
        if (Array.isArray(parsed)) {
          setItems(parsed.slice(0, MAX_COMPARE));
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items, hydrated]);

  const showToast = React.useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const isSelected = React.useCallback(
    (id: string) => items.some((item) => item.id === id),
    [items]
  );

  const toggleInstaller = React.useCallback(
    (installer: InstallerRecord) => {
      setItems((prev) => {
        const exists = prev.some((i) => i.id === installer.id);
        if (exists) {
          showToast(`Removed ${installer.name} from comparison`);
          return prev.filter((i) => i.id !== installer.id);
        }
        if (prev.length >= MAX_COMPARE) {
          showToast(
            `Compare holds up to ${MAX_COMPARE} installers. Remove one to add another.`
          );
          return prev;
        }
        showToast(`Added ${installer.name} to comparison`);
        return [...prev, installer];
      });
    },
    [showToast]
  );

  const addInstaller = React.useCallback(
    (installer: InstallerRecord) => {
      let added = false;
      setItems((prev) => {
        if (prev.some((i) => i.id === installer.id)) {
          return prev;
        }
        if (prev.length >= MAX_COMPARE) {
          showToast(
            `Compare holds up to ${MAX_COMPARE} installers. Remove or swap one first.`
          );
          return prev;
        }
        added = true;
        showToast(`Added ${installer.name} to comparison`);
        return [...prev, installer];
      });
      return added;
    },
    [showToast]
  );

  const replaceInstaller = React.useCallback(
    (index: number, installer: InstallerRecord) => {
      setItems((prev) => {
        const withoutDuplicate = prev.filter(
          (item, i) => item.id !== installer.id || i === index
        );
        const next = [...withoutDuplicate];
        if (index >= 0 && index < next.length) {
          next[index] = installer;
        } else if (next.length < MAX_COMPARE) {
          next.push(installer);
        }
        return next.slice(0, MAX_COMPARE);
      });
      showToast(`Swapped in ${installer.name}`);
    },
    [showToast]
  );

  const setInstallers = React.useCallback((next: InstallerRecord[]) => {
    setItems(next.slice(0, MAX_COMPARE));
  }, []);

  const removeInstaller = React.useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clearAll = React.useCallback(() => {
    setItems([]);
  }, []);

  const compareHref = React.useMemo(() => buildCompareHref(items), [items]);
  const hideDock =
    pathname.startsWith("/compare") || pathname.startsWith("/admin");

  return (
    <CompareContext.Provider
      value={{
        items,
        hydrated,
        compareHref,
        isSelected,
        toggleInstaller,
        addInstaller,
        replaceInstaller,
        setInstallers,
        removeInstaller,
        clearAll,
        showToast,
      }}
    >
      {children}

      {/* Accessible toast feedback */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 top-20 z-50 max-w-sm rounded-xl border border-teal/40 bg-obsidian px-4 py-3 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      ) : null}

      {/* Floating Comparison Dock (hidden on /compare and /admin) */}
      {items.length > 0 && !hideDock ? (
        <div
          role="region"
          aria-label="Installer comparison dock"
          className="fixed inset-x-3 bottom-4 z-40 mx-auto max-w-4xl rounded-2xl border border-teal/40 bg-obsidian/95 p-3 text-white shadow-2xl backdrop-blur-md sm:inset-x-6 sm:p-4"
        >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-aqua/15 px-2.5 py-1 text-xs font-semibold text-aqua tabular-nums">
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  {items.length} / {MAX_COMPARE} selected
                </span>

                {items.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs text-white"
                  >
                    <span className="max-w-[140px] truncate font-medium">
                      {item.name.replace(" (Demo Listing)", "")}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeInstaller(item.id)}
                      aria-label={`Remove ${item.name} from comparison`}
                      className="rounded p-0.5 text-white/70 hover:bg-white/15 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearAll}
                  className="rounded-lg px-2.5 py-1.5 text-xs text-white/70 transition-colors hover:text-white cursor-pointer"
                >
                  Clear
                </button>
                <Link
                  href={compareHref}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-teal px-4 text-xs font-bold text-obsidian transition-colors hover:bg-aqua"
                >
                  <span>Compare side by side</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
      ) : null}
    </CompareContext.Provider>
  );
}
