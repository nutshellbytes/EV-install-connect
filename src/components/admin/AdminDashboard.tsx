"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Building2,
  Check,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  Globe,
  Inbox,
  KeyRound,
  LogOut,
  Mail,
  Menu,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { BrandWordmark } from "@/components/ui/BrandLogo";
import { AdminAnalyticsOverview } from "@/components/admin/AdminCharts";
import { WebAnalyticsDashboard } from "@/components/admin/WebAnalyticsDashboard";
import {
  InstallerEditorModal,
  type EditableInstallerData,
} from "@/components/admin/InstallerEditorModal";
import type {
  AdminInstaller,
  AdminRegistration,
  AdminSection,
  OverviewPayload,
} from "@/components/admin/types";
import {
  isClientTurnstileActive,
  TurnstileWidget,
  type TurnstileWidgetHandle,
} from "@/components/forms/TurnstileWidget";

function safeParseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function countAuditScore(installer: AdminInstaller): number {
  return [
    installer.companyClaimed,
    installer.companyRegistrationChecked,
    installer.certificationIndependentlyVerified,
    installer.contactDetailsConfirmed,
  ].filter(Boolean).length;
}

const SECTION_META: Record<
  AdminSection,
  { group: "ANALYTICS" | "DATA & QUEUES"; label: string; breadcrumb: string }
> = {
  overview: {
    group: "ANALYTICS",
    label: "Insights & Funnel",
    breadcrumb: "Insights",
  },
  analytics: {
    group: "ANALYTICS",
    label: "Web Analytics",
    breadcrumb: "Web Analytics",
  },
  registrations: {
    group: "DATA & QUEUES",
    label: "Registrations Queue",
    breadcrumb: "Registrations",
  },
  verification: {
    group: "DATA & QUEUES",
    label: "Directory Matrix",
    breadcrumb: "Directory",
  },
  quotes: {
    group: "DATA & QUEUES",
    label: "Quote Enquiries",
    breadcrumb: "Quotes",
  },
  claims: {
    group: "DATA & QUEUES",
    label: "Ownership Claims",
    breadcrumb: "Claims",
  },
  contacts: {
    group: "DATA & QUEUES",
    label: "Contact Inbox",
    breadcrumb: "Inbox",
  },
};

function StatusTag({ status }: { status: string }) {
  const styles: Record<string, string> = {
    approved: "bg-mint text-obsidian border-obsidian/15",
    matched: "bg-mint/75 text-obsidian border-obsidian/15",
    contacted: "bg-tint text-brand border-teal/30",
    in_progress: "bg-tint text-brand border-teal/30",
    resolved: "bg-mint text-obsidian border-obsidian/15",
    pending: "bg-blush text-obsidian border-obsidian/15",
    new: "bg-canvas text-obsidian border-border",
    rejected: "bg-red-50 text-red-800 border-red-200",
    closed: "bg-canvas text-muted border-border",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-bold capitalize",
        styles[status] ?? styles.new
      )}
    >
      {status.replace("_", " ")}
    </span>
  );
}

function TactileSwitch({
  checked,
  disabled,
  label,
  accent = "teal",
  onToggle,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  accent?: "teal" | "obsidian";
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-45",
        checked
          ? accent === "obsidian"
            ? "border-obsidian bg-obsidian"
            : "border-teal bg-teal"
          : "border-border-strong bg-canvas"
      )}
    >
      <span
        className={cn(
          "inline-block h-3.5 w-3.5 transform rounded-full shadow-xs transition-transform",
          checked
            ? accent === "obsidian"
              ? "translate-x-[18px] bg-aqua"
              : "translate-x-[18px] bg-obsidian"
            : "translate-x-[2px] bg-muted/60"
        )}
      />
    </button>
  );
}

interface BulkProgressState {
  actionLabel: string;
  processed: number;
  total: number;
  currentBatch: number;
  totalBatches: number;
  publishedCount: number;
  phase: "running" | "syncing" | "cancelling";
}

async function runChunkedPost<
  T extends {
    ok?: boolean;
    error?: string;
    affected?: number;
    publishedCount?: number;
  },
>(
  url: string,
  ids: string[],
  extraPayload: Record<string, unknown>,
  options: {
    chunkSize?: number;
    onProgress?: (update: {
      processed: number;
      total: number;
      currentBatch: number;
      totalBatches: number;
      publishedCount: number;
    }) => void;
    shouldCancel?: () => boolean;
  } = {}
): Promise<{
  totalAffected: number;
  totalPublished: number;
  cancelled: boolean;
}> {
  const chunkSize = options.chunkSize ?? 40;
  const total = ids.length;
  const totalBatches = Math.max(1, Math.ceil(total / chunkSize));
  let totalAffected = 0;
  let totalPublished = 0;
  let processed = 0;
  let cancelled = false;

  for (let i = 0; i < total; i += chunkSize) {
    if (options.shouldCancel?.()) {
      cancelled = true;
      break;
    }

    const currentBatch = Math.floor(i / chunkSize) + 1;
    const chunk = ids.slice(i, i + chunkSize);

    const res = await fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: chunk, ...extraPayload }),
    });
    const json = (await res.json()) as T;
    if (!res.ok || !json.ok) {
      throw new Error(json.error || "Bulk action failed.");
    }

    totalAffected += json.affected ?? chunk.length;
    totalPublished += json.publishedCount ?? 0;
    processed = Math.min(total, i + chunk.length);

    options.onProgress?.({
      processed,
      total,
      currentBatch,
      totalBatches,
      publishedCount: totalPublished,
    });
  }

  return { totalAffected, totalPublished, cancelled };
}

export function AdminDashboard({
  keyRequired,
  notConfigured = false,
}: {
  keyRequired: boolean;
  notConfigured?: boolean;
}) {
  const [keyInput, setKeyInput] = React.useState("");
  const [turnstileToken, setTurnstileToken] = React.useState("");
  const turnstileRef = React.useRef<TurnstileWidgetHandle>(null);
  const [needsAuth, setNeedsAuth] = React.useState(keyRequired);
  const [serverNotConfigured, setServerNotConfigured] =
    React.useState(notConfigured);
  const [data, setData] = React.useState<OverviewPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [section, setSection] = React.useState<AdminSection>("overview");
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  // Global workbench filters
  const [searchQuery, setSearchQuery] = React.useState("");
  const [cityFilter, setCityFilter] = React.useState("all");

  // Registration queue filters & bulk selection
  const [regStatusFilter, setRegStatusFilter] = React.useState<
    "all" | "pending" | "approved" | "rejected"
  >("pending");
  const [regSchemeFilter, setRegSchemeFilter] = React.useState("all");
  const [regSignalFilter, setRegSignalFilter] = React.useState<
    "all" | "email" | "website" | "ozev"
  >("all");
  const [regPage, setRegPage] = React.useState(1);
  const [regPageSize, setRegPageSize] = React.useState(25);
  const [selectedRegIds, setSelectedRegIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [expandedRegId, setExpandedRegId] = React.useState<string | null>(null);
  const [reviewNotesMap, setReviewNotesMap] = React.useState<
    Record<string, string>
  >({});

  // Directory verification filters & bulk selection
  const [auditFilter, setAuditFilter] = React.useState<
    "all" | "live" | "needs_review" | "verified" | "sponsored" | "demo"
  >("all");
  const [instPage, setInstPage] = React.useState(1);
  const [instPageSize, setInstPageSize] = React.useState(25);
  const [selectedInstIds, setSelectedInstIds] = React.useState<Set<string>>(
    () => new Set()
  );

  // Quotes filters & bulk selection
  const [quoteStatusFilter, setQuoteStatusFilter] = React.useState<
    "all" | "new" | "matched" | "contacted" | "closed"
  >("all");
  const [expandedQuoteId, setExpandedQuoteId] = React.useState<string | null>(
    null
  );
  const [selectedQuoteIds, setSelectedQuoteIds] = React.useState<Set<string>>(
    () => new Set()
  );

  // Editor modal & busy states
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingInstaller, setEditingInstaller] =
    React.useState<EditableInstallerData | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [bulkProgress, setBulkProgress] =
    React.useState<BulkProgressState | null>(null);
  const cancelBulkRef = React.useRef(false);
  const [confirmDeleteScope, setConfirmDeleteScope] = React.useState<
    "registrations" | "installers" | "quotes" | null
  >(null);

  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const loadOverview = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const json = (await res.json()) as Partial<OverviewPayload> & {
        ok?: boolean;
        error?: string;
        notConfigured?: boolean;
        requiresKey?: boolean;
      };
      if (res.status === 503 && json.notConfigured) {
        setServerNotConfigured(true);
        setNeedsAuth(true);
        setData(null);
        return;
      }
      if (res.status === 401 && json.requiresKey) {
        setNeedsAuth(true);
        setData(null);
        return;
      }
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Unable to load admin records.");
      }
      setServerNotConfigured(false);
      setNeedsAuth(false);
      setData(json as OverviewPayload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to reach admin API."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!notConfigured) {
      void loadOverview();
    } else {
      setLoading(false);
    }
  }, [loadOverview, notConfigured]);

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  React.useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Reset pagination when filters change
  React.useEffect(() => {
    setRegPage(1);
    setConfirmDeleteScope(null);
  }, [searchQuery, cityFilter, regStatusFilter, regSchemeFilter, regSignalFilter]);

  React.useEffect(() => {
    setInstPage(1);
    setConfirmDeleteScope(null);
  }, [searchQuery, cityFilter, auditFilter]);

  // ---- Auth handlers ----
  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusyId("login");
    try {
      const res = await fetch("/api/admin/session", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: keyInput.trim(),
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        notConfigured?: boolean;
      };
      if (res.status === 503 && json.notConfigured) {
        setServerNotConfigured(true);
        return;
      }
      if (!res.ok || !json.ok) {
        setError(json.error || "Invalid admin access key.");
        return;
      }
      setKeyInput("");
      setNeedsAuth(false);
      await loadOverview();
    } catch {
      setError("Network error while verifying admin access key.");
    } finally {
      turnstileRef.current?.reset();
      setBusyId(null);
    }
  }

  async function handleSignOut() {
    setBusyId("logout");
    try {
      await fetch("/api/admin/session", {
        method: "DELETE",
        credentials: "same-origin",
      });
    } finally {
      setBusyId(null);
      setData(null);
      setNeedsAuth(true);
    }
  }

  // ---- Single-row mutation handlers ----
  async function reviewRegistration(
    id: string,
    status: "approved" | "rejected" | "pending"
  ) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/registrations/${id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          reviewNotes: reviewNotesMap[id] ?? undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        approvedInstallerSlug?: string | null;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Unable to update registration.");
      }
      setToast(
        status === "approved" && json.approvedInstallerSlug
          ? `Approved & published /installers/${json.approvedInstallerSlug}`
          : `Registration marked ${status}.`
      );
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleVerificationFlag(
    installerId: string,
    field:
      | "companyClaimed"
      | "companyRegistrationChecked"
      | "certificationIndependentlyVerified"
      | "contactDetailsConfirmed"
      | "isSponsored",
    nextValue: boolean
  ) {
    setBusyId(`${installerId}:${field}`);
    setError(null);
    try {
      const res = await fetch(`/api/admin/installers/${installerId}/verification`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: nextValue }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Unable to update verification.");
      }
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteInstaller(id: string, name: string) {
    if (!window.confirm(`Delete "${name}" from the directory?`)) return;
    setBusyId(`del:${id}`);
    setError(null);
    try {
      const res = await fetch(`/api/admin/installers/${id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Delete failed.");
      setToast(`Deleted ${name}.`);
      setSelectedInstIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function purgeDemoRecords() {
    if (
      !window.confirm(
        "Remove all seeded demonstration installer profiles from the database?"
      )
    ) {
      return;
    }
    setBusyId("purge-demo");
    setError(null);
    try {
      const res = await fetch("/api/admin/demo", {
        method: "DELETE",
        credentials: "same-origin",
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        deletedCount?: number;
      };
      if (!res.ok || !json.ok) throw new Error(json.error || "Purge failed.");
      setToast(`Removed ${json.deletedCount ?? 0} demo installer records.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Purge failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function updateQuoteStatus(id: string, status: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/quotes/${id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Update failed.");
      setToast(`Quote updated to ${status}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function reviewClaim(id: string, status: "approved" | "rejected") {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/claims/${id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Update failed.");
      setToast(`Claim ${status}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function updateContactStatus(id: string, status: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/contacts/${id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Update failed.");
      setToast(`Message marked ${status.replace("_", " ")}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  // ---- Bulk Operation Handlers ----
  async function handleBulkRegistrations(
    action: "approve" | "reject" | "pending" | "delete"
  ) {
    const ids = [...selectedRegIds];
    if (ids.length === 0 || bulkProgress) return;

    if (action === "delete" && confirmDeleteScope !== "registrations") {
      setConfirmDeleteScope("registrations");
      return;
    }

    const chunkSize = action === "approve" ? 20 : 40;
    const totalBatches = Math.max(1, Math.ceil(ids.length / chunkSize));
    const actionLabel =
      action === "approve"
        ? "Publishing contractors"
        : action === "delete"
          ? "Deleting registrations"
          : action === "reject"
            ? "Rejecting registrations"
            : "Resetting to pending";

    setConfirmDeleteScope(null);
    setError(null);
    cancelBulkRef.current = false;
    setBulkProgress({
      actionLabel,
      processed: 0,
      total: ids.length,
      currentBatch: 0,
      totalBatches,
      publishedCount: 0,
      phase: "running",
    });

    try {
      const { totalAffected, totalPublished, cancelled } = await runChunkedPost(
        "/api/admin/registrations/bulk",
        ids,
        { action },
        {
          chunkSize,
          shouldCancel: () => cancelBulkRef.current,
          onProgress: (p) =>
            setBulkProgress((prev) =>
              prev
                ? {
                    ...prev,
                    processed: p.processed,
                    currentBatch: p.currentBatch,
                    publishedCount: p.publishedCount,
                  }
                : null
            ),
        }
      );

      setBulkProgress((prev) => (prev ? { ...prev, phase: "syncing" } : null));
      setSelectedRegIds(new Set());
      await loadOverview();
      setToast(
        cancelled
          ? `Stopped early — processed ${totalAffected.toLocaleString("en-GB")} of ${ids.length.toLocaleString("en-GB")} registrations.`
          : action === "approve"
            ? `Approved ${totalAffected.toLocaleString("en-GB")} registrations (${totalPublished.toLocaleString("en-GB")} published live).`
            : action === "delete"
              ? `Deleted ${totalAffected.toLocaleString("en-GB")} registrations.`
              : `Updated ${totalAffected.toLocaleString("en-GB")} registrations to ${action}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk operation failed.");
    } finally {
      cancelBulkRef.current = false;
      setBulkProgress(null);
    }
  }

  async function handleBulkInstallers(
    action:
      | "verify_scheme"
      | "unverify_scheme"
      | "confirm_contact"
      | "check_registration"
      | "set_sponsored"
      | "unset_sponsored"
      | "delete"
  ) {
    const ids = [...selectedInstIds];
    if (ids.length === 0 || bulkProgress) return;

    if (action === "delete" && confirmDeleteScope !== "installers") {
      setConfirmDeleteScope("installers");
      return;
    }

    const chunkSize = 35;
    const totalBatches = Math.max(1, Math.ceil(ids.length / chunkSize));
    const labelMap: Record<typeof action, string> = {
      verify_scheme: "Verifying electrical schemes",
      unverify_scheme: "Removing scheme verification",
      confirm_contact: "Confirming contact details",
      check_registration: "Marking company registration checked",
      set_sponsored: "Enabling sponsored placement",
      unset_sponsored: "Removing sponsored placement",
      delete: "Deleting directory listings",
    };

    setConfirmDeleteScope(null);
    setError(null);
    cancelBulkRef.current = false;
    setBulkProgress({
      actionLabel: labelMap[action],
      processed: 0,
      total: ids.length,
      currentBatch: 0,
      totalBatches,
      publishedCount: 0,
      phase: "running",
    });

    try {
      const { totalAffected, cancelled } = await runChunkedPost(
        "/api/admin/installers/bulk",
        ids,
        { action },
        {
          chunkSize,
          shouldCancel: () => cancelBulkRef.current,
          onProgress: (p) =>
            setBulkProgress((prev) =>
              prev
                ? {
                    ...prev,
                    processed: p.processed,
                    currentBatch: p.currentBatch,
                  }
                : null
            ),
        }
      );

      setBulkProgress((prev) => (prev ? { ...prev, phase: "syncing" } : null));
      setSelectedInstIds(new Set());
      await loadOverview();
      setToast(
        cancelled
          ? `Stopped early — updated ${totalAffected.toLocaleString("en-GB")} of ${ids.length.toLocaleString("en-GB")} listings.`
          : action === "delete"
            ? `Deleted ${totalAffected.toLocaleString("en-GB")} directory listings.`
            : `Updated ${totalAffected.toLocaleString("en-GB")} directory listings.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk operation failed.");
    } finally {
      cancelBulkRef.current = false;
      setBulkProgress(null);
    }
  }

  async function handleBulkQuotes(
    payload: { action: "status"; status: string } | { action: "delete" }
  ) {
    const ids = [...selectedQuoteIds];
    if (ids.length === 0 || bulkProgress) return;

    if (payload.action === "delete" && confirmDeleteScope !== "quotes") {
      setConfirmDeleteScope("quotes");
      return;
    }

    const chunkSize = 40;
    const totalBatches = Math.max(1, Math.ceil(ids.length / chunkSize));
    const actionLabel =
      payload.action === "delete"
        ? "Deleting quote enquiries"
        : `Marking quotes as ${payload.status}`;

    setConfirmDeleteScope(null);
    setError(null);
    cancelBulkRef.current = false;
    setBulkProgress({
      actionLabel,
      processed: 0,
      total: ids.length,
      currentBatch: 0,
      totalBatches,
      publishedCount: 0,
      phase: "running",
    });

    try {
      const { totalAffected, cancelled } = await runChunkedPost(
        "/api/admin/quotes/bulk",
        ids,
        payload,
        {
          chunkSize,
          shouldCancel: () => cancelBulkRef.current,
          onProgress: (p) =>
            setBulkProgress((prev) =>
              prev
                ? {
                    ...prev,
                    processed: p.processed,
                    currentBatch: p.currentBatch,
                  }
                : null
            ),
        }
      );

      setBulkProgress((prev) => (prev ? { ...prev, phase: "syncing" } : null));
      setSelectedQuoteIds(new Set());
      await loadOverview();
      setToast(
        cancelled
          ? `Stopped early — processed ${totalAffected.toLocaleString("en-GB")} of ${ids.length.toLocaleString("en-GB")} quotes.`
          : payload.action === "delete"
            ? `Deleted ${totalAffected.toLocaleString("en-GB")} quote enquiries.`
            : `Marked ${totalAffected.toLocaleString("en-GB")} quotes as ${payload.status}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk operation failed.");
    } finally {
      cancelBulkRef.current = false;
      setBulkProgress(null);
    }
  }

  function openEditModal(inst: AdminInstaller) {
    setEditingInstaller({
      id: inst.id,
      slug: inst.slug,
      name: inst.name,
      citySlug: inst.citySlug,
      shortDescription: inst.shortDescription,
      description: inst.description,
      postcodeAreas: safeParseArray(inst.postcodeAreasJson),
      serviceAreas: safeParseArray(inst.serviceAreasJson),
      segments: safeParseArray(inst.segmentsJson) as Array<
        "residential" | "commercial"
      >,
      services: safeParseArray(inst.servicesJson),
      chargerBrands: safeParseArray(inst.chargerBrandsJson),
      websiteUrl: inst.websiteUrl,
      phoneDisplay: inst.phoneDisplay,
      emailDisplay: inst.emailDisplay,
      openingHoursSummary: inst.openingHoursSummary,
      registrationNote: inst.registrationNote,
      isDemoRecord: inst.isDemoRecord,
      isSponsored: inst.isSponsored,
      companyClaimed: inst.companyClaimed,
      companyRegistrationChecked: inst.companyRegistrationChecked,
      certificationIndependentlyVerified:
        inst.certificationIndependentlyVerified,
      contactDetailsConfirmed: inst.contactDetailsConfirmed,
    });
    setEditorOpen(true);
  }

  // ---- Filtered datasets ----
  const q = searchQuery.trim().toLowerCase();

  const filteredRegistrations = React.useMemo(() => {
    const list = data?.registrations ?? [];
    return list.filter((r) => {
      if (regStatusFilter !== "all" && r.status !== regStatusFilter) return false;
      if (
        cityFilter !== "all" &&
        r.city.trim().toLowerCase() !== cityFilter.toLowerCase()
      ) {
        return false;
      }
      if (regSchemeFilter !== "all" && r.schemeMembership !== regSchemeFilter) {
        return false;
      }
      if (regSignalFilter === "email" && !(r.email && r.email.includes("@"))) {
        return false;
      }
      if (regSignalFilter === "website" && !r.websiteUrl) return false;
      if (regSignalFilter === "ozev" && r.ozevAuthorised !== "yes") return false;
      if (q) {
        const hay =
          `${r.companyName} ${r.city} ${r.postcodeAreas} ${r.email} ${r.phone} ${r.referenceId} ${r.schemeMembership} ${r.schemeRegistrationNumber ?? ""} ${r.reviewNotes ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    data?.registrations,
    regStatusFilter,
    cityFilter,
    regSchemeFilter,
    regSignalFilter,
    q,
  ]);

  const regTotalPages = Math.max(
    1,
    Math.ceil(filteredRegistrations.length / regPageSize)
  );
  const pagedRegistrations = React.useMemo(
    () =>
      filteredRegistrations.slice(
        (regPage - 1) * regPageSize,
        regPage * regPageSize
      ),
    [filteredRegistrations, regPage, regPageSize]
  );

  const filteredInstallers = React.useMemo(() => {
    const list = data?.installers ?? [];
    return list.filter((inst) => {
      if (
        cityFilter !== "all" &&
        inst.cityName.toLowerCase() !== cityFilter.toLowerCase() &&
        inst.citySlug.toLowerCase() !== cityFilter.toLowerCase()
      ) {
        return false;
      }
      if (auditFilter === "live" && inst.isDemoRecord) return false;
      if (auditFilter === "demo" && !inst.isDemoRecord) return false;
      if (
        auditFilter === "needs_review" &&
        (inst.isDemoRecord || inst.certificationIndependentlyVerified)
      ) {
        return false;
      }
      if (
        auditFilter === "verified" &&
        !inst.certificationIndependentlyVerified
      ) {
        return false;
      }
      if (auditFilter === "sponsored" && !inst.isSponsored) return false;
      if (q) {
        const hay =
          `${inst.name} ${inst.cityName} ${inst.region} ${inst.postcodeAreasJson} ${inst.emailDisplay ?? ""} ${inst.phoneDisplay ?? ""} ${inst.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.installers, cityFilter, auditFilter, q]);

  const instTotalPages = Math.max(
    1,
    Math.ceil(filteredInstallers.length / instPageSize)
  );
  const pagedInstallers = React.useMemo(
    () =>
      filteredInstallers.slice(
        (instPage - 1) * instPageSize,
        instPage * instPageSize
      ),
    [filteredInstallers, instPage, instPageSize]
  );

  const filteredQuotes = React.useMemo(() => {
    const list = data?.quotes ?? [];
    return list.filter((item) => {
      if (quoteStatusFilter !== "all" && item.status !== quoteStatusFilter) {
        return false;
      }
      if (q) {
        const hay =
          `${item.referenceId} ${item.fullName} ${item.email} ${item.postcode} ${item.preferredBrand} ${item.propertyType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.quotes, quoteStatusFilter, q]);

  // Selection helpers
  const allRegsOnPageSelected =
    pagedRegistrations.length > 0 &&
    pagedRegistrations.every((r) => selectedRegIds.has(r.id));

  const allInstOnPageSelected =
    pagedInstallers.length > 0 &&
    pagedInstallers.every((i) => selectedInstIds.has(i.id));

  const allQuotesSelected =
    filteredQuotes.length > 0 &&
    filteredQuotes.every((item) => selectedQuoteIds.has(item.id));

  function toggleSetItem(
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    id: string
  ) {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function togglePageSelection(
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    items: Array<{ id: string }>,
    allSelected: boolean
  ) {
    setter((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const item of items) next.delete(item.id);
      } else {
        for (const item of items) next.add(item.id);
      }
      return next;
    });
  }

  // City dropdown options with counts
  const cityCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const r of data?.registrations ?? []) {
      const key = r.city.trim();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    for (const i of data?.installers ?? []) {
      if (!i.isDemoRecord) {
        map.set(i.cityName, (map.get(i.cityName) ?? 0) + 1);
      }
    }
    return map;
  }, [data?.registrations, data?.installers]);

  // ---- Auth Gate View ----
  if (needsAuth) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border border-b-2 bg-white p-7 shadow-sm">
          <div className="flex items-center justify-between">
            <BrandWordmark subtitle="Operations Workbench" />
            <span className="rounded bg-mint px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-obsidian">
              Admin
            </span>
          </div>

          <div className="mt-6 border-t border-border pt-6">
            <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight text-obsidian">
              {serverNotConfigured
                ? "Admin authentication not configured"
                : "Sign in to EVInstallConnect Admin"}
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              {serverNotConfigured
                ? "Set ADMIN_ACCESS_KEY and ADMIN_SESSION_SECRET on your Cloudflare Worker before opening the operations workbench."
                : "Enter your admin access key to manage UK contractor verification, bulk publishing, and quote routing."}
            </p>

            {error ? (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                {error}
              </div>
            ) : null}

            {!serverNotConfigured ? (
              <form onSubmit={handleUnlock} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="admin-access-key"
                    className="block text-xs font-bold text-obsidian"
                  >
                    Admin access key
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-access-key"
                      type="password"
                      autoFocus
                      required
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value)}
                      placeholder="Enter access key..."
                      className="h-10 w-full rounded-lg border border-border bg-canvas pl-9 pr-3 text-sm text-obsidian outline-none focus:border-obsidian focus:bg-white"
                    />
                  </div>
                </div>
                <TurnstileWidget
                  ref={turnstileRef}
                  action="admin_login"
                  onTokenChange={setTurnstileToken}
                />
                <button
                  type="submit"
                  disabled={
                    busyId === "login" ||
                    !keyInput.trim() ||
                    (isClientTurnstileActive && !turnstileToken)
                  }
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-obsidian px-4 text-sm font-bold text-aqua transition-colors hover:bg-forest disabled:opacity-50 cursor-pointer"
                >
                  {busyId === "login" ? "Verifying..." : "Open Workbench"}
                </button>
              </form>
            ) : null}

            <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-xs text-muted">
              <Link href="/" className="font-semibold text-obsidian hover:underline">
                &larr; Return to public site
              </Link>
              <span className="font-mono text-[10px]">HMAC Session</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---- Navigation Sidebar Content ----
  const navItems: Array<{
    id: AdminSection;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: "blush" | "mint" | "neutral";
  }> = [
    { id: "overview", icon: BarChart3 },
    { id: "analytics", icon: Activity },
    {
      id: "registrations",
      icon: FileCheck2,
      badge: data?.counts.pendingRegistrations,
      badgeTone: (data?.counts.pendingRegistrations ?? 0) > 0 ? "blush" : "neutral",
    },
    {
      id: "verification",
      icon: ShieldCheck,
      badge: data?.counts.liveInstallers,
      badgeTone: "mint",
    },
    {
      id: "quotes",
      icon: Inbox,
      badge: data?.counts.quotes,
      badgeTone: "neutral",
    },
    {
      id: "claims",
      icon: Building2,
      badge: data?.counts.pendingClaims,
      badgeTone: (data?.counts.pendingClaims ?? 0) > 0 ? "blush" : "neutral",
    },
    {
      id: "contacts",
      icon: Mail,
      badge: data?.counts.newContactMessages,
      badgeTone: (data?.counts.newContactMessages ?? 0) > 0 ? "blush" : "neutral",
    },
  ];

  const renderSidebar = () => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-14 items-center justify-between border-b border-border px-4">
        <Link href="/admin" className="inline-flex items-center">
          <BrandWordmark size="sm" subtitle="Operations" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-obsidian lg:hidden cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {(["ANALYTICS", "DATA & QUEUES"] as const).map((group) => (
          <div key={group}>
            <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted">
              {group}
            </p>
            <nav className="space-y-0.5" aria-label={group}>
              {navItems
                .filter((item) => SECTION_META[item.id].group === group)
                .map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-semibold transition-colors cursor-pointer",
                        active
                          ? "bg-obsidian text-white shadow-xs"
                          : "text-obsidian/80 hover:bg-canvas hover:text-obsidian"
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            active ? "text-aqua" : "text-muted"
                          )}
                        />
                        <span className="truncate">
                          {SECTION_META[item.id].label}
                        </span>
                      </span>
                      {item.badge !== undefined ? (
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
                            active
                              ? "bg-white/15 text-aqua"
                              : item.badgeTone === "blush"
                                ? "bg-blush text-obsidian"
                                : item.badgeTone === "mint"
                                  ? "bg-mint/70 text-obsidian"
                                  : "bg-canvas text-muted ring-1 ring-border"
                          )}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
            </nav>
          </div>
        ))}

        {/* Quick CSV Exports */}
        <div className="border-t border-border pt-4">
          <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted">
            EXPORT CSV
          </p>
          <div className="grid grid-cols-3 gap-1.5 px-1">
            {(
              [
                { type: "registrations", label: "Queue" },
                { type: "installers", label: "Live" },
                { type: "quotes", label: "Quotes" },
              ] as const
            ).map((exp) => (
              <a
                key={exp.type}
                href={`/api/admin/export?type=${exp.type}`}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-border bg-canvas py-1.5 text-[11px] font-semibold text-obsidian hover:border-obsidian/30 hover:bg-mint/30"
              >
                <Download className="h-3 w-3 text-brand" />
                {exp.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Rail Status + Sign Out */}
      <div className="space-y-2 border-t border-border bg-canvas/70 p-3">
        <div className="flex items-center justify-between rounded-lg border border-border bg-white px-2.5 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-obsidian">
            <Database className="h-3.5 w-3.5 text-teal" />
            {data?.databaseMode === "cloudflare-d1-binding"
              ? "Cloudflare D1"
              : data?.databaseMode === "cloudflare-d1-http"
                ? "D1 HTTP"
                : "Local SQLite"}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-brand">
            <span className="h-1.5 w-1.5 rounded-full bg-teal" />
            LIVE
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            href="/"
            target="_blank"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-obsidian hover:bg-canvas"
          >
            <span>Public site</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-muted" />
          </Link>
          <Link
            href="/admin/outreach"
            className="inline-flex items-center justify-center rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-obsidian hover:border-forest hover:text-forest"
          >
            Outreach
          </Link>
          {keyRequired ? (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={busyId === "logout"}
              className="inline-flex items-center justify-center rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-muted hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-obsidian">
      {/* Desktop Left Navigation Rail */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-border lg:block">
        {renderSidebar()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-obsidian/50 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 h-full w-64 border-r border-border shadow-xl">
            {renderSidebar()}
          </div>
        </div>
      ) : null}

      {/* Main Workbench Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Command Bar */}
        <header className="sticky top-0 z-30 flex h-14 flex-wrap items-center justify-between gap-3 border-b border-border bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          {/* Sleek Real-Time Top Progress Hairline for single actions, refresh, and bulk jobs */}
          {loading || busyId || bulkProgress ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] overflow-hidden bg-mint/40"
            >
              {bulkProgress ? (
                <div
                  style={{
                    width: `${
                      bulkProgress.phase === "syncing"
                        ? 100
                        : Math.max(
                            4,
                            Math.round(
                              (bulkProgress.processed /
                                Math.max(bulkProgress.total, 1)) *
                                100
                            )
                          )
                    }%`,
                  }}
                  className="h-full bg-gradient-to-r from-teal to-aqua transition-all duration-300 ease-out"
                />
              ) : (
                <div className="animate-progress-indeterminate h-full w-1/2 bg-gradient-to-r from-transparent via-teal to-aqua" />
              )}
            </div>
          ) : null}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border text-obsidian hover:bg-canvas lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="hidden font-semibold text-muted sm:inline">
                EVInstallConnect
              </span>
              <span className="hidden text-muted/50 sm:inline">/</span>
              <span className="font-bold text-obsidian">
                {SECTION_META[section].label}
              </span>
              {cityFilter !== "all" ? (
                <>
                  <span className="text-muted/50">/</span>
                  <button
                    type="button"
                    onClick={() => setCityFilter("all")}
                    className="inline-flex items-center gap-1 rounded bg-mint px-2 py-0.5 text-[11px] font-bold text-obsidian cursor-pointer"
                  >
                    {cityFilter} &times;
                  </button>
                </>
              ) : null}
            </div>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2 sm:flex-initial">
            {/* Search input */}
            <div className="relative hidden w-56 md:block lg:w-64">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search company, postcode... (⌘K)"
                className="h-8 w-full rounded-lg border border-border bg-canvas pl-8 pr-3 text-xs text-obsidian outline-none placeholder:text-muted focus:border-obsidian focus:bg-white"
              />
            </div>

            {/* Global City Hub Selector */}
            <select
              aria-label="Filter by UK city hub"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="h-8 max-w-[165px] rounded-lg border border-border bg-canvas px-2.5 text-xs font-semibold text-obsidian outline-none focus:border-obsidian focus:bg-white cursor-pointer"
            >
              <option value="all">All 25 UK Hubs</option>
              {(data?.cities ?? []).map((c) => {
                const count = cityCounts.get(c.name) ?? 0;
                return (
                  <option key={c.slug} value={c.name}>
                    {c.name} ({count})
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              onClick={() => {
                setEditingInstaller(null);
                setEditorOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-obsidian px-3 text-xs font-bold text-aqua transition-colors hover:bg-forest cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add installer</span>
            </button>

            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={loading}
              aria-label="Refresh data"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-obsidian hover:bg-canvas disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", loading && "animate-spin")}
              />
            </button>
          </div>
        </header>

        {/* Alerts & Toast Bar */}
        <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-5 pb-28 sm:px-6">
          {error ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800">
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                {error}
              </span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-red-700 hover:text-red-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : null}

          {toast ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-obsidian/20 bg-obsidian px-4 py-2.5 text-xs font-semibold text-white shadow-md">
              <span className="inline-flex items-center gap-2">
                <Check className="h-4 w-4 text-aqua" />
                {toast}
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Mobile Search Bar */}
          <div className="relative md:hidden">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search company, city, postcode..."
              className="h-9 w-full rounded-lg border border-border bg-white pl-8 pr-3 text-xs text-obsidian outline-none focus:border-obsidian"
            />
          </div>

          {loading && !data ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 animate-pulse rounded-xl border border-border bg-white"
                />
              ))}
            </div>
          ) : null}

          {/* ==================== 1. ANALYTICS & INSIGHTS VIEW ==================== */}
          {data && section === "overview" ? (
            <AdminAnalyticsOverview
              data={data}
              selectedCity={cityFilter}
              onSelectCity={(city) => {
                setCityFilter(city);
              }}
              onNavigate={(target) => setSection(target)}
              onFilterScheme={(scheme) => {
                if (scheme === "OZEV") {
                  setRegSchemeFilter("all");
                  setRegSignalFilter("ozev");
                } else {
                  setRegSchemeFilter(scheme);
                  setRegSignalFilter("all");
                }
                setRegStatusFilter("pending");
                setSection("registrations");
              }}
            />
          ) : null}

          {/* ==================== 1B. VERCEL-STYLE GA4 WEB ANALYTICS ==================== */}
          {section === "analytics" ? <WebAnalyticsDashboard /> : null}

          {/* ==================== 2. REGISTRATIONS QUEUE (WITH BULK OPS) ==================== */}
          {data && section === "registrations" ? (
            <section className="overflow-hidden rounded-xl border border-border border-b-2 bg-white">
              {/* Filter Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-canvas/60 px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "pending", label: "Pending" },
                      { id: "approved", label: "Approved" },
                      { id: "rejected", label: "Rejected" },
                      { id: "all", label: "All" },
                    ] as const
                  ).map((tab) => {
                    const count =
                      tab.id === "all"
                        ? data.registrations.length
                        : data.registrations.filter((r) => r.status === tab.id)
                            .length;
                    const active = regStatusFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRegStatusFilter(tab.id)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer",
                          active
                            ? "border-obsidian bg-obsidian text-aqua"
                            : "border-border bg-white text-obsidian hover:bg-canvas"
                        )}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={cn(
                            "font-mono text-[10px] tabular-nums",
                            active ? "text-mint" : "text-muted"
                          )}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs text-muted">
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <select
                      aria-label="Filter by electrical scheme"
                      value={regSchemeFilter}
                      onChange={(e) => setRegSchemeFilter(e.target.value)}
                      className="h-7 rounded-md border border-border bg-white px-2 text-xs font-semibold text-obsidian cursor-pointer"
                    >
                      <option value="all">All schemes</option>
                      <option value="NICEIC">NICEIC</option>
                      <option value="NAPIT">NAPIT</option>
                      <option value="ECA">ECA</option>
                      <option value="SELECT">SELECT</option>
                      <option value="OTHER">Other trade scheme</option>
                      <option value="NONE">None</option>
                    </select>
                  </div>

                  <select
                    aria-label="Filter by enrichment signal"
                    value={regSignalFilter}
                    onChange={(e) =>
                      setRegSignalFilter(
                        e.target.value as "all" | "email" | "website" | "ozev"
                      )
                    }
                    className="h-7 rounded-md border border-border bg-white px-2 text-xs font-semibold text-obsidian cursor-pointer"
                  >
                    <option value="all">All records</option>
                    <option value="email">Has email</option>
                    <option value="website">Has website</option>
                    <option value="ozev">OZEV authorised</option>
                  </select>

                  <select
                    aria-label="Rows per page"
                    value={regPageSize}
                    onChange={(e) => {
                      setRegPageSize(Number(e.target.value));
                      setRegPage(1);
                    }}
                    className="h-7 rounded-md border border-border bg-white px-2 font-mono text-xs font-semibold text-obsidian cursor-pointer"
                  >
                    <option value={25}>25 / page</option>
                    <option value={50}>50 / page</option>
                    <option value={100}>100 / page</option>
                  </select>
                </div>
              </div>

              {/* Select-All Matching Filter Banner */}
              {allRegsOnPageSelected &&
              filteredRegistrations.length > pagedRegistrations.length ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-mint/40 px-4 py-2 text-xs text-obsidian">
                  <span>
                    All <strong>{pagedRegistrations.length}</strong> contractors
                    on this page are selected.
                  </span>
                  {selectedRegIds.size < filteredRegistrations.length ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedRegIds(
                          new Set(filteredRegistrations.map((r) => r.id))
                        )
                      }
                      className="font-bold underline decoration-obsidian underline-offset-2 cursor-pointer"
                    >
                      Select all {filteredRegistrations.length} matching filter
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedRegIds(new Set())}
                      className="font-bold underline cursor-pointer"
                    >
                      Clear all {selectedRegIds.size} selected
                    </button>
                  )}
                </div>
              ) : null}

              {/* Dense Analytical Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-canvas/80 text-[11px] font-bold uppercase tracking-wider text-muted">
                      <th className="w-10 px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            togglePageSelection(
                              setSelectedRegIds,
                              pagedRegistrations,
                              allRegsOnPageSelected
                            )
                          }
                          aria-label="Select all on page"
                          className="inline-flex items-center justify-center text-obsidian cursor-pointer"
                        >
                          {allRegsOnPageSelected ? (
                            <CheckSquare className="h-4 w-4 text-teal" />
                          ) : (
                            <Square className="h-4 w-4 text-muted" />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2.5">Company &amp; Ref</th>
                      <th className="px-3 py-2.5">City &amp; Postcodes</th>
                      <th className="px-3 py-2.5">Scheme</th>
                      <th className="px-3 py-2.5">Contact Signals</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80">
                    {pagedRegistrations.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-12 text-center text-sm text-muted"
                        >
                          No contractor registrations match the current filters.
                        </td>
                      </tr>
                    ) : (
                      pagedRegistrations.map((reg: AdminRegistration) => {
                        const checked = selectedRegIds.has(reg.id);
                        const expanded = expandedRegId === reg.id;
                        return (
                          <React.Fragment key={reg.id}>
                            <tr
                              className={cn(
                                "transition-colors",
                                checked ? "bg-mint/25" : "hover:bg-canvas/70"
                              )}
                            >
                              <td className="px-3 py-2.5 align-top">
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleSetItem(setSelectedRegIds, reg.id)
                                  }
                                  aria-label={`Select ${reg.companyName}`}
                                  className="mt-0.5 inline-flex text-obsidian cursor-pointer"
                                >
                                  {checked ? (
                                    <CheckSquare className="h-4 w-4 text-teal" />
                                  ) : (
                                    <Square className="h-4 w-4 text-muted/70" />
                                  )}
                                </button>
                              </td>
                              <td className="px-3 py-2.5 align-top">
                                <div className="flex items-start gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedRegId(expanded ? null : reg.id)
                                    }
                                    className="mt-0.5 text-muted hover:text-obsidian cursor-pointer"
                                    aria-label="Toggle details"
                                  >
                                    {expanded ? (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                  <div className="min-w-0">
                                    <p className="font-bold text-obsidian">
                                      {reg.companyName}
                                    </p>
                                    <p className="mt-0.5 font-mono text-[10px] text-muted">
                                      {reg.referenceId} &middot;{" "}
                                      {reg.segments === "both"
                                        ? "Home + Commercial"
                                        : reg.segments}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-2.5 align-top">
                                <p className="font-semibold text-obsidian">
                                  {reg.city}
                                </p>
                                <p className="mt-0.5 font-mono text-[10px] text-muted">
                                  {reg.postcodeAreas}
                                </p>
                              </td>
                              <td className="px-3 py-2.5 align-top">
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-bold text-obsidian ring-1 ring-border">
                                    {reg.schemeMembership}
                                  </span>
                                  {reg.ozevAuthorised === "yes" ? (
                                    <span className="rounded bg-mint px-1.5 py-0.5 font-mono text-[10px] font-bold text-obsidian">
                                      OZEV
                                    </span>
                                  ) : null}
                                </div>
                                {reg.schemeRegistrationNumber ? (
                                  <p className="mt-1 font-mono text-[10px] text-muted">
                                    {reg.schemeRegistrationNumber}
                                  </p>
                                ) : null}
                              </td>
                              <td className="px-3 py-2.5 align-top">
                                <div className="space-y-0.5 text-[11px]">
                                  {reg.phone ? (
                                    <p className="flex items-center gap-1 font-mono text-obsidian">
                                      <Phone className="h-3 w-3 text-teal" />
                                      {reg.phone}
                                    </p>
                                  ) : null}
                                  {reg.email ? (
                                    <p className="flex items-center gap-1 text-obsidian">
                                      <Mail className="h-3 w-3 text-brand" />
                                      <span className="max-w-[190px] truncate">
                                        {reg.email}
                                      </span>
                                    </p>
                                  ) : (
                                    <span className="text-[10px] text-muted">
                                      No public email
                                    </span>
                                  )}
                                  {reg.websiteUrl ? (
                                    <a
                                      href={reg.websiteUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-brand hover:underline"
                                    >
                                      <Globe className="h-3 w-3" />
                                      Website
                                      <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  ) : null}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 align-top">
                                <StatusTag status={reg.status} />
                                {reg.approvedInstallerSlug ? (
                                  <Link
                                    href={`/installers/${reg.approvedInstallerSlug}`}
                                    target="_blank"
                                    className="mt-1 block text-[10px] font-semibold text-brand hover:underline"
                                  >
                                    View live &rarr;
                                  </Link>
                                ) : null}
                              </td>
                              <td className="px-3 py-2.5 align-top text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  {reg.status !== "approved" ? (
                                    <button
                                      type="button"
                                      disabled={busyId === reg.id}
                                      onClick={() =>
                                        void reviewRegistration(
                                          reg.id,
                                          "approved"
                                        )
                                      }
                                      className="rounded-md bg-obsidian px-2.5 py-1 text-[11px] font-bold text-aqua hover:bg-forest disabled:opacity-45 cursor-pointer"
                                    >
                                      Approve
                                    </button>
                                  ) : null}
                                  {reg.status !== "rejected" ? (
                                    <button
                                      type="button"
                                      disabled={busyId === reg.id}
                                      onClick={() =>
                                        void reviewRegistration(
                                          reg.id,
                                          "rejected"
                                        )
                                      }
                                      className="rounded-md border border-border bg-white px-2 py-1 text-[11px] font-semibold text-muted hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-45 cursor-pointer"
                                    >
                                      Reject
                                    </button>
                                  ) : null}
                                </div>
                              </td>
                            </tr>

                            {expanded ? (
                              <tr className="bg-canvas/90">
                                <td colSpan={7} className="px-6 py-3.5">
                                  <div className="grid gap-3 md:grid-cols-12">
                                    <div className="md:col-span-7">
                                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Verification &amp; Source Notes
                                      </p>
                                      <p className="mt-1 text-xs leading-relaxed text-obsidian/85">
                                        {reg.reviewNotes || "No notes logged."}
                                      </p>
                                      <p className="mt-1.5 font-mono text-[10px] text-muted">
                                        Submitted contact: {reg.contactName} &middot; Logged{" "}
                                        {formatShortDate(reg.createdAt)}
                                      </p>
                                    </div>
                                    <div className="md:col-span-5">
                                      <label className="block text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Update review note
                                      </label>
                                      <input
                                        type="text"
                                        value={
                                          reviewNotesMap[reg.id] ??
                                          reg.reviewNotes ??
                                          ""
                                        }
                                        onChange={(e) =>
                                          setReviewNotesMap((prev) => ({
                                            ...prev,
                                            [reg.id]: e.target.value,
                                          }))
                                        }
                                        className="mt-1 h-8 w-full rounded-md border border-border bg-white px-2.5 text-xs text-obsidian outline-none focus:border-obsidian"
                                      />
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            ) : null}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/60 px-4 py-2.5 text-xs">
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  Showing{" "}
                  {filteredRegistrations.length === 0
                    ? 0
                    : (regPage - 1) * regPageSize + 1}
                  &ndash;
                  {Math.min(regPage * regPageSize, filteredRegistrations.length)}{" "}
                  of {filteredRegistrations.length} registrations
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={regPage <= 1}
                    onClick={() => setRegPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-white px-2 font-semibold text-obsidian disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="px-2 font-mono text-[11px] font-bold tabular-nums">
                    {regPage} / {regTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={regPage >= regTotalPages}
                    onClick={() =>
                      setRegPage((p) => Math.min(regTotalPages, p + 1))
                    }
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-white px-2 font-semibold text-obsidian disabled:opacity-40 cursor-pointer"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </section>
          ) : null}

          {/* ==================== 3. DIRECTORY & VERIFICATION MATRIX (WITH BULK OPS) ==================== */}
          {data && section === "verification" ? (
            <section className="overflow-hidden rounded-xl border border-border border-b-2 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-canvas/60 px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "live", label: "Live" },
                      { id: "needs_review", label: "Needs Audit" },
                      { id: "verified", label: "Scheme Verified" },
                      { id: "sponsored", label: "Sponsored" },
                      { id: "demo", label: "Demo" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAuditFilter(tab.id)}
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer",
                        auditFilter === tab.id
                          ? "border-obsidian bg-obsidian text-aqua"
                          : "border-border bg-white text-obsidian hover:bg-canvas"
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {data.counts.demoInstallers > 0 ? (
                    <button
                      type="button"
                      onClick={() => void purgeDemoRecords()}
                      disabled={busyId === "purge-demo"}
                      className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      Purge {data.counts.demoInstallers} demo
                    </button>
                  ) : null}
                  <select
                    aria-label="Installers per page"
                    value={instPageSize}
                    onChange={(e) => {
                      setInstPageSize(Number(e.target.value));
                      setInstPage(1);
                    }}
                    className="h-7 rounded-md border border-border bg-white px-2 font-mono text-xs font-semibold text-obsidian cursor-pointer"
                  >
                    <option value={25}>25 / page</option>
                    <option value={50}>50 / page</option>
                    <option value={100}>100 / page</option>
                  </select>
                </div>
              </div>

              {allInstOnPageSelected &&
              filteredInstallers.length > pagedInstallers.length ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-mint/40 px-4 py-2 text-xs text-obsidian">
                  <span>
                    All <strong>{pagedInstallers.length}</strong> installers on
                    this page are selected.
                  </span>
                  {selectedInstIds.size < filteredInstallers.length ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedInstIds(
                          new Set(filteredInstallers.map((i) => i.id))
                        )
                      }
                      className="font-bold underline cursor-pointer"
                    >
                      Select all {filteredInstallers.length} matching filter
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedInstIds(new Set())}
                      className="font-bold underline cursor-pointer"
                    >
                      Clear selection
                    </button>
                  )}
                </div>
              ) : null}

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-canvas/80 text-[11px] font-bold uppercase tracking-wider text-muted">
                      <th className="w-10 px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            togglePageSelection(
                              setSelectedInstIds,
                              pagedInstallers,
                              allInstOnPageSelected
                            )
                          }
                          aria-label="Select all installers on page"
                          className="inline-flex text-obsidian cursor-pointer"
                        >
                          {allInstOnPageSelected ? (
                            <CheckSquare className="h-4 w-4 text-teal" />
                          ) : (
                            <Square className="h-4 w-4 text-muted" />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2.5">Installer &amp; Hub</th>
                      <th className="px-2 py-2.5 text-center">Audit</th>
                      <th className="px-2 py-2.5 text-center">Claimed</th>
                      <th className="px-2 py-2.5 text-center">Reg Check</th>
                      <th className="px-2 py-2.5 text-center">Scheme</th>
                      <th className="px-2 py-2.5 text-center">Contact</th>
                      <th className="px-2 py-2.5 text-center">Sponsored</th>
                      <th className="px-3 py-2.5 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80">
                    {pagedInstallers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="px-4 py-12 text-center text-sm text-muted"
                        >
                          No published installers match yet. Approve contractors
                          from the Registrations Queue or click &ldquo;Add
                          installer&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      pagedInstallers.map((inst) => {
                        const checked = selectedInstIds.has(inst.id);
                        const score = countAuditScore(inst);
                        return (
                          <tr
                            key={inst.id}
                            className={cn(
                              "transition-colors",
                              checked ? "bg-mint/25" : "hover:bg-canvas/70"
                            )}
                          >
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleSetItem(setSelectedInstIds, inst.id)
                                }
                                aria-label={`Select ${inst.name}`}
                                className="inline-flex text-obsidian cursor-pointer"
                              >
                                {checked ? (
                                  <CheckSquare className="h-4 w-4 text-teal" />
                                ) : (
                                  <Square className="h-4 w-4 text-muted/70" />
                                )}
                              </button>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-2">
                                <Link
                                  href={`/installers/${inst.slug}`}
                                  target="_blank"
                                  className="font-bold text-obsidian hover:text-brand hover:underline"
                                >
                                  {inst.name}
                                </Link>
                                {inst.isDemoRecord ? (
                                  <span className="rounded bg-blush px-1.5 py-0.5 font-mono text-[10px] font-bold text-obsidian">
                                    DEMO
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-[11px] text-muted">
                                {inst.cityName} &middot;{" "}
                                {inst.certifications
                                  .map((c) => c.code)
                                  .join(", ") || "No scheme listed"}
                              </p>
                            </td>
                            <td className="px-2 py-2.5 text-center">
                              <span
                                className={cn(
                                  "inline-flex rounded px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums",
                                  score === 4
                                    ? "bg-obsidian text-aqua"
                                    : score >= 2
                                      ? "bg-mint text-obsidian"
                                      : "bg-blush text-obsidian"
                                )}
                              >
                                {score}/4
                              </span>
                            </td>
                            <td className="px-2 py-2.5 text-center">
                              <TactileSwitch
                                checked={inst.companyClaimed}
                                disabled={busyId === `${inst.id}:companyClaimed`}
                                label={`Toggle claimed for ${inst.name}`}
                                onToggle={() =>
                                  void toggleVerificationFlag(
                                    inst.id,
                                    "companyClaimed",
                                    !inst.companyClaimed
                                  )
                                }
                              />
                            </td>
                            <td className="px-2 py-2.5 text-center">
                              <TactileSwitch
                                checked={inst.companyRegistrationChecked}
                                disabled={
                                  busyId ===
                                  `${inst.id}:companyRegistrationChecked`
                                }
                                label={`Toggle registration checked for ${inst.name}`}
                                onToggle={() =>
                                  void toggleVerificationFlag(
                                    inst.id,
                                    "companyRegistrationChecked",
                                    !inst.companyRegistrationChecked
                                  )
                                }
                              />
                            </td>
                            <td className="px-2 py-2.5 text-center">
                              <TactileSwitch
                                checked={inst.certificationIndependentlyVerified}
                                disabled={
                                  busyId ===
                                  `${inst.id}:certificationIndependentlyVerified`
                                }
                                label={`Toggle scheme verified for ${inst.name}`}
                                onToggle={() =>
                                  void toggleVerificationFlag(
                                    inst.id,
                                    "certificationIndependentlyVerified",
                                    !inst.certificationIndependentlyVerified
                                  )
                                }
                              />
                            </td>
                            <td className="px-2 py-2.5 text-center">
                              <TactileSwitch
                                checked={inst.contactDetailsConfirmed}
                                disabled={
                                  busyId ===
                                  `${inst.id}:contactDetailsConfirmed`
                                }
                                label={`Toggle contact confirmed for ${inst.name}`}
                                onToggle={() =>
                                  void toggleVerificationFlag(
                                    inst.id,
                                    "contactDetailsConfirmed",
                                    !inst.contactDetailsConfirmed
                                  )
                                }
                              />
                            </td>
                            <td className="px-2 py-2.5 text-center">
                              <TactileSwitch
                                checked={inst.isSponsored}
                                accent="obsidian"
                                disabled={busyId === `${inst.id}:isSponsored`}
                                label={`Toggle sponsored for ${inst.name}`}
                                onToggle={() =>
                                  void toggleVerificationFlag(
                                    inst.id,
                                    "isSponsored",
                                    !inst.isSponsored
                                  )
                                }
                              />
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(inst)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-white text-obsidian hover:bg-canvas cursor-pointer"
                                  title="Edit installer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void deleteInstaller(inst.id, inst.name)
                                  }
                                  disabled={busyId === `del:${inst.id}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-white text-muted hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                                  title="Delete installer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas/60 px-4 py-2.5 text-xs">
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  {filteredInstallers.length} installers matching
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={instPage <= 1}
                    onClick={() => setInstPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-white px-2 font-semibold text-obsidian disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="px-2 font-mono text-[11px] font-bold tabular-nums">
                    {instPage} / {instTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={instPage >= instTotalPages}
                    onClick={() =>
                      setInstPage((p) => Math.min(instTotalPages, p + 1))
                    }
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-white px-2 font-semibold text-obsidian disabled:opacity-40 cursor-pointer"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </section>
          ) : null}

          {/* ==================== 4. QUOTE ENQUIRIES (WITH BULK OPS) ==================== */}
          {data && section === "quotes" ? (
            <section className="overflow-hidden rounded-xl border border-border border-b-2 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-canvas/60 px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["all", "new", "matched", "contacted", "closed"] as const).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setQuoteStatusFilter(st)}
                        className={cn(
                          "rounded-md border px-2.5 py-1 text-xs font-bold capitalize cursor-pointer",
                          quoteStatusFilter === st
                            ? "border-obsidian bg-obsidian text-aqua"
                            : "border-border bg-white text-obsidian hover:bg-canvas"
                        )}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  {filteredQuotes.length} quotes
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-canvas/80 text-[11px] font-bold uppercase tracking-wider text-muted">
                      <th className="w-10 px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            togglePageSelection(
                              setSelectedQuoteIds,
                              filteredQuotes,
                              allQuotesSelected
                            )
                          }
                          aria-label="Select all quotes"
                          className="inline-flex text-obsidian cursor-pointer"
                        >
                          {allQuotesSelected ? (
                            <CheckSquare className="h-4 w-4 text-teal" />
                          ) : (
                            <Square className="h-4 w-4 text-muted" />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2.5">Reference &amp; Customer</th>
                      <th className="px-3 py-2.5">Postcode</th>
                      <th className="px-3 py-2.5">Project</th>
                      <th className="px-3 py-2.5">Matched Pros</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80">
                    {filteredQuotes.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-12 text-center text-sm text-muted"
                        >
                          No quote enquiries match this filter yet.
                        </td>
                      </tr>
                    ) : (
                      filteredQuotes.map((quote) => {
                        const checked = selectedQuoteIds.has(quote.id);
                        const expanded = expandedQuoteId === quote.id;
                        return (
                          <React.Fragment key={quote.id}>
                            <tr
                              className={cn(
                                checked ? "bg-mint/25" : "hover:bg-canvas/70"
                              )}
                            >
                              <td className="px-3 py-2.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleSetItem(setSelectedQuoteIds, quote.id)
                                  }
                                  className="inline-flex text-obsidian cursor-pointer"
                                >
                                  {checked ? (
                                    <CheckSquare className="h-4 w-4 text-teal" />
                                  ) : (
                                    <Square className="h-4 w-4 text-muted/70" />
                                  )}
                                </button>
                              </td>
                              <td className="px-3 py-2.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedQuoteId(
                                      expanded ? null : quote.id
                                    )
                                  }
                                  className="flex items-center gap-1.5 text-left font-bold text-obsidian hover:text-brand cursor-pointer"
                                >
                                  {expanded ? (
                                    <ChevronDown className="h-3.5 w-3.5 text-muted" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5 text-muted" />
                                  )}
                                  {quote.fullName}
                                </button>
                                <p className="mt-0.5 pl-5 font-mono text-[10px] text-muted">
                                  {quote.referenceId} &middot;{" "}
                                  {formatShortDate(quote.createdAt)}
                                </p>
                              </td>
                              <td className="px-3 py-2.5 font-mono font-bold text-obsidian">
                                {quote.postcode}
                              </td>
                              <td className="px-3 py-2.5">
                                <p className="font-semibold capitalize text-obsidian">
                                  {quote.installationType} &middot;{" "}
                                  {quote.propertyType}
                                </p>
                                <p className="text-[11px] text-muted">
                                  Brand: {quote.preferredBrand} &middot;{" "}
                                  {quote.timeframe}
                                </p>
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="rounded bg-canvas px-2 py-0.5 font-mono text-[11px] font-bold text-obsidian ring-1 ring-border">
                                  {quote.matches.length} matched
                                </span>
                              </td>
                              <td className="px-3 py-2.5">
                                <select
                                  aria-label={`Status for ${quote.referenceId}`}
                                  value={quote.status}
                                  disabled={busyId === quote.id}
                                  onChange={(e) =>
                                    void updateQuoteStatus(
                                      quote.id,
                                      e.target.value
                                    )
                                  }
                                  className="h-7 rounded-md border border-border bg-white px-2 text-xs font-bold capitalize text-obsidian cursor-pointer"
                                >
                                  <option value="new">new</option>
                                  <option value="matched">matched</option>
                                  <option value="contacted">contacted</option>
                                  <option value="closed">closed</option>
                                </select>
                              </td>
                            </tr>
                            {expanded ? (
                              <tr className="bg-canvas/90">
                                <td colSpan={6} className="px-6 py-3.5">
                                  <div className="grid gap-4 md:grid-cols-2">
                                    <div>
                                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Contact &amp; Project Notes
                                      </p>
                                      <p className="mt-1 text-xs text-obsidian">
                                        {quote.email} &middot; {quote.phone}
                                      </p>
                                      <p className="mt-1 text-xs text-muted">
                                        Parking: {quote.parkingSituation}
                                      </p>
                                      {quote.projectNotes ? (
                                        <p className="mt-1.5 rounded border border-border bg-white p-2 text-xs text-obsidian">
                                          {quote.projectNotes}
                                        </p>
                                      ) : null}
                                    </div>
                                    <div>
                                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                        Matched Installers
                                      </p>
                                      {quote.matches.length === 0 ? (
                                        <p className="mt-1 text-xs text-muted">
                                          No automatic matches yet.
                                        </p>
                                      ) : (
                                        <ul className="mt-1 space-y-1">
                                          {quote.matches.map((m) => (
                                            <li
                                              key={m.id}
                                              className="flex items-center justify-between rounded border border-border bg-white px-2.5 py-1 text-xs"
                                            >
                                              <span className="font-semibold text-obsidian">
                                                {m.installer.name} (
                                                {m.installer.cityName})
                                              </span>
                                              <span className="font-mono text-[10px] font-bold text-brand">
                                                Score {m.matchScore}
                                              </span>
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            ) : null}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* ==================== 5. OWNERSHIP CLAIMS ==================== */}
          {data && section === "claims" ? (
            <section className="overflow-hidden rounded-xl border border-border border-b-2 bg-white">
              <div className="border-b border-border bg-canvas/60 px-4 py-3 text-xs font-bold text-obsidian">
                Profile Ownership Claims ({data.claims.length})
              </div>
              <div className="divide-y divide-border">
                {data.claims.length === 0 ? (
                  <p className="px-4 py-12 text-center text-sm text-muted">
                    No ownership claims submitted yet.
                  </p>
                ) : (
                  data.claims.map((claim) => (
                    <div
                      key={claim.id}
                      className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-obsidian">
                            {claim.installer?.name ?? claim.installerSlug}
                          </span>
                          <StatusTag status={claim.status} />
                          <span className="font-mono text-[10px] text-muted">
                            {claim.referenceId}
                          </span>
                        </div>
                        <p className="text-xs text-obsidian/80">
                          {claim.claimantName} ({claim.roleInCompany}) &middot;{" "}
                          <span className="font-mono">{claim.businessEmail}</span>
                        </p>
                        <p className="text-xs text-muted">
                          {claim.verificationNote}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {claim.status !== "approved" ? (
                          <button
                            type="button"
                            disabled={busyId === claim.id}
                            onClick={() => void reviewClaim(claim.id, "approved")}
                            className="rounded-md bg-obsidian px-3 py-1.5 text-xs font-bold text-aqua hover:bg-forest cursor-pointer"
                          >
                            Approve ownership
                          </button>
                        ) : null}
                        {claim.status !== "rejected" ? (
                          <button
                            type="button"
                            disabled={busyId === claim.id}
                            onClick={() => void reviewClaim(claim.id, "rejected")}
                            className="rounded-md border border-border bg-white px-3 py-1.5 text-xs font-semibold text-muted hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          >
                            Reject
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          ) : null}

          {/* ==================== 6. CONTACT INBOX ==================== */}
          {data && section === "contacts" ? (
            <section className="overflow-hidden rounded-xl border border-border border-b-2 bg-white">
              <div className="border-b border-border bg-canvas/60 px-4 py-3 text-xs font-bold text-obsidian">
                Contact Inbox ({data.contactMessages.length})
              </div>
              <div className="divide-y divide-border">
                {data.contactMessages.length === 0 ? (
                  <p className="px-4 py-12 text-center text-sm text-muted">
                    No contact messages received yet.
                  </p>
                ) : (
                  data.contactMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-start"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-obsidian">
                            {msg.name}
                          </span>
                          <span className="rounded bg-canvas px-2 py-0.5 font-mono text-[10px] font-bold text-obsidian ring-1 ring-border">
                            {msg.topic}
                          </span>
                          <StatusTag status={msg.status} />
                        </div>
                        <p className="font-mono text-[11px] text-muted">
                          {msg.email} &middot; {formatShortDate(msg.createdAt)}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-obsidian/85">
                          {msg.message}
                        </p>
                      </div>
                      <select
                        aria-label={`Status for ${msg.referenceId}`}
                        value={msg.status}
                        disabled={busyId === msg.id}
                        onChange={(e) =>
                          void updateContactStatus(msg.id, e.target.value)
                        }
                        className="h-8 shrink-0 rounded-md border border-border bg-white px-2.5 text-xs font-bold text-obsidian cursor-pointer"
                      >
                        <option value="new">New</option>
                        <option value="in_progress">In progress</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>
                  ))
                )}
              </div>
            </section>
          ) : null}
        </div>
      </div>

      {/* ==================== PROGRESSIVE BULK OPERATION STATUS CARD ==================== */}
      {bulkProgress ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 w-[min(94vw,520px)] -translate-x-1/2 rounded-2xl border border-aqua/35 bg-obsidian p-4 text-white shadow-2xl"
        >
          {(() => {
            const pct =
              bulkProgress.phase === "syncing"
                ? 100
                : Math.round(
                    (bulkProgress.processed / Math.max(bulkProgress.total, 1)) *
                      100
                  );
            return (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-aqua" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        {bulkProgress.phase === "syncing"
                          ? "Syncing updated directory..."
                          : bulkProgress.phase === "cancelling"
                            ? "Stopping after current batch..."
                            : bulkProgress.actionLabel}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-mint/80 tabular-nums">
                        {bulkProgress.processed.toLocaleString("en-GB")} /{" "}
                        {bulkProgress.total.toLocaleString("en-GB")} items
                        {bulkProgress.totalBatches > 1
                          ? ` · Batch ${Math.min(
                              bulkProgress.currentBatch +
                                (bulkProgress.phase === "running" &&
                                bulkProgress.processed < bulkProgress.total
                                  ? 1
                                  : 0),
                              bulkProgress.totalBatches
                            )} of ${bulkProgress.totalBatches}`
                          : ""}
                        {bulkProgress.publishedCount > 0
                          ? ` · +${bulkProgress.publishedCount.toLocaleString("en-GB")} live`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-md bg-aqua/15 px-2 py-0.5 font-mono text-xs font-bold text-aqua tabular-nums">
                      {pct}%
                    </span>
                    {bulkProgress.phase === "running" &&
                    bulkProgress.totalBatches > 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          cancelBulkRef.current = true;
                          setBulkProgress((prev) =>
                            prev ? { ...prev, phase: "cancelling" } : null
                          );
                        }}
                        className="rounded-md border border-white/20 px-2 py-1 text-[11px] font-semibold text-white/85 hover:bg-white/10 cursor-pointer"
                      >
                        Stop
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Smooth Progress Track */}
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/12">
                  <div
                    style={{ width: `${Math.max(pct, 3)}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-teal via-aqua to-mint transition-all duration-300 ease-out"
                  />
                </div>
              </>
            );
          })()}
        </div>
      ) : null}

      {/* ==================== STICKY FLOATING BULK ACTION BARS ==================== */}
      {!bulkProgress && section === "registrations" && selectedRegIds.size > 0 ? (
        <div className="fixed bottom-5 left-1/2 z-40 flex max-w-[94vw] -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl border border-aqua/30 bg-obsidian px-4 py-2.5 text-xs text-white shadow-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-aqua px-2 py-0.5 font-mono text-xs font-bold text-obsidian tabular-nums">
            {selectedRegIds.size.toLocaleString("en-GB")} selected
          </span>

          <button
            type="button"
            onClick={() => void handleBulkRegistrations("approve")}
            className="inline-flex items-center gap-1.5 rounded-md bg-teal px-3 py-1.5 font-bold text-obsidian hover:bg-aqua cursor-pointer"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Approve &amp; Publish
          </button>
          <button
            type="button"
            onClick={() => void handleBulkRegistrations("reject")}
            className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => void handleBulkRegistrations("pending")}
            className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Pending
          </button>
          <button
            type="button"
            onClick={() => void handleBulkRegistrations("delete")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-bold cursor-pointer",
              confirmDeleteScope === "registrations"
                ? "bg-red-500 text-white"
                : "bg-red-500/20 text-red-200 hover:bg-red-500/35"
            )}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {confirmDeleteScope === "registrations"
              ? "Confirm Delete?"
              : "Delete"}
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedRegIds(new Set());
              setConfirmDeleteScope(null);
            }}
            className="ml-1 rounded-md p-1 text-white/60 hover:text-white cursor-pointer"
            aria-label="Clear selection"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {!bulkProgress && section === "verification" && selectedInstIds.size > 0 ? (
        <div className="fixed bottom-5 left-1/2 z-40 flex max-w-[94vw] -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl border border-aqua/30 bg-obsidian px-4 py-2.5 text-xs text-white shadow-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-aqua px-2 py-0.5 font-mono text-xs font-bold text-obsidian tabular-nums">
            {selectedInstIds.size.toLocaleString("en-GB")} selected
          </span>

          <button
            type="button"
            onClick={() => void handleBulkInstallers("verify_scheme")}
            className="inline-flex items-center gap-1 rounded-md bg-teal px-2.5 py-1.5 font-bold text-obsidian hover:bg-aqua cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Verify Scheme
          </button>
          <button
            type="button"
            onClick={() => void handleBulkInstallers("confirm_contact")}
            className="rounded-md bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            Confirm Contact
          </button>
          <button
            type="button"
            onClick={() => void handleBulkInstallers("check_registration")}
            className="rounded-md bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            Check Reg
          </button>
          <button
            type="button"
            onClick={() => void handleBulkInstallers("set_sponsored")}
            className="rounded-md bg-white/10 px-2.5 py-1.5 font-semibold text-mint hover:bg-white/20 cursor-pointer"
          >
            Sponsor
          </button>
          <button
            type="button"
            onClick={() => void handleBulkInstallers("delete")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-bold cursor-pointer",
              confirmDeleteScope === "installers"
                ? "bg-red-500 text-white"
                : "bg-red-500/20 text-red-200 hover:bg-red-500/35"
            )}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {confirmDeleteScope === "installers"
              ? "Confirm Delete?"
              : "Delete"}
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedInstIds(new Set());
              setConfirmDeleteScope(null);
            }}
            className="ml-1 rounded-md p-1 text-white/60 hover:text-white cursor-pointer"
            aria-label="Clear selection"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {!bulkProgress && section === "quotes" && selectedQuoteIds.size > 0 ? (
        <div className="fixed bottom-5 left-1/2 z-40 flex max-w-[94vw] -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl border border-aqua/30 bg-obsidian px-4 py-2.5 text-xs text-white shadow-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-aqua px-2 py-0.5 font-mono text-xs font-bold text-obsidian tabular-nums">
            {selectedQuoteIds.size.toLocaleString("en-GB")} quotes
          </span>

          <button
            type="button"
            onClick={() =>
              void handleBulkQuotes({ action: "status", status: "matched" })
            }
            className="rounded-md bg-teal px-2.5 py-1.5 font-bold text-obsidian hover:bg-aqua cursor-pointer"
          >
            Mark Matched
          </button>
          <button
            type="button"
            onClick={() =>
              void handleBulkQuotes({
                action: "status",
                status: "contacted",
              })
            }
            className="rounded-md bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            Contacted
          </button>
          <button
            type="button"
            onClick={() =>
              void handleBulkQuotes({ action: "status", status: "closed" })
            }
            className="rounded-md bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => void handleBulkQuotes({ action: "delete" })}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-bold cursor-pointer",
              confirmDeleteScope === "quotes"
                ? "bg-red-500 text-white"
                : "bg-red-500/20 text-red-200 hover:bg-red-500/35"
            )}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {confirmDeleteScope === "quotes" ? "Confirm Delete?" : "Delete"}
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedQuoteIds(new Set());
              setConfirmDeleteScope(null);
            }}
            className="ml-1 rounded-md p-1 text-white/60 hover:text-white cursor-pointer"
            aria-label="Clear selection"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Installer Create / Edit Modal */}
      <InstallerEditorModal
        open={editorOpen}
        initial={editingInstaller}
        cities={data?.cities ?? []}
        onClose={() => {
          setEditorOpen(false);
          setEditingInstaller(null);
        }}
        onSaved={(msg) => {
          setEditorOpen(false);
          setEditingInstaller(null);
          setToast(msg);
          void loadOverview();
        }}
      />
    </div>
  );
}
