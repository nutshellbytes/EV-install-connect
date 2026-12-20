"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Mail,
  RefreshCw,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";

interface OutreachStats {
  queued: number;
  sent: number;
  failed: number;
  skipped: number;
  replied: number;
  eligibleInstallers: number;
}

interface OutreachEmailRow {
  id: string;
  installerId: string;
  installerSlug: string;
  companyName: string;
  citySlug: string;
  cityName: string;
  toEmail: string;
  subject: string;
  templateType: string;
  status: string;
  scheduledFor: string;
  sentAt: string | null;
  errorMessage: string | null;
  replied: boolean;
  previewText?: string;
}

interface CityOption {
  slug: string;
  name: string;
}

interface OutreachDashboardProps {
  keyRequired: boolean;
  notConfigured: boolean;
}

const STATUS_BADGE: Record<string, string> = {
  queued: "bg-amber-50 text-amber-800 border-amber-200",
  sent: "bg-emerald-50 text-emerald-800 border-emerald-200",
  failed: "bg-rose-50 text-rose-800 border-rose-200",
  skipped: "bg-slate-100 text-slate-700 border-slate-200",
};

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

export function OutreachDashboard({
  keyRequired,
  notConfigured,
}: OutreachDashboardProps) {
  const [adminKey, setAdminKey] = useState("");
  const [needsAuth, setNeedsAuth] = useState(keyRequired);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [citySlug, setCitySlug] = useState("");
  const [batchLimit, setBatchLimit] = useState(15);
  const [windowHours, setWindowHours] = useState(24);

  const [stats, setStats] = useState<OutreachStats>({
    queued: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    replied: 0,
    eligibleInstallers: 0,
  });
  const [cities, setCities] = useState<CityOption[]>([]);
  const [emails, setEmails] = useState<OutreachEmailRow[]>([]);
  const [previewRow, setPreviewRow] = useState<OutreachEmailRow | null>(null);

  const loadData = useCallback(
    async (filter = statusFilter) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (filter && filter !== "all") params.set("status", filter);
        const res = await fetch(`/api/admin/outreach?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.status === 401) {
          setNeedsAuth(true);
          return;
        }
        const data = (await res.json()) as {
          stats?: OutreachStats;
          cities?: CityOption[];
          emails?: OutreachEmailRow[];
          error?: string;
        };
        if (!res.ok) {
          setError(data.error ?? "Failed to load outreach log.");
          return;
        }
        setNeedsAuth(false);
        if (data.stats) setStats(data.stats);
        if (data.cities) setCities(data.cities);
        if (data.emails) setEmails(data.emails);
      } catch {
        setError("Network error while loading outreach data.");
      } finally {
        setLoading(false);
      }
    },
    [statusFilter]
  );

  useEffect(() => {
    void loadData(statusFilter);
  }, [loadData, statusFilter]);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: adminKey }),
      });
      if (!res.ok) {
        setError("Invalid admin access key.");
        return;
      }
      setNeedsAuth(false);
      setAdminKey("");
      await loadData(statusFilter);
    } catch {
      setError("Failed to sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function runAction(
    payload: Record<string, unknown>,
    successMsg: (data: Record<string, unknown>) => string
  ) {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as Record<string, unknown>;
      if (!res.ok) {
        setError(String(data.error ?? "Action failed."));
        return;
      }
      setMessage(successMsg(data));
      await loadData(statusFilter);
    } catch {
      setError("Network error while running action.");
    } finally {
      setBusy(false);
    }
  }

  if (notConfigured) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-obsidian">
          Admin Console Not Configured
        </h1>
        <p className="mt-3 text-sm text-muted">
          Set <code>ADMIN_ACCESS_KEY</code> in your environment to enable the
          outreach dashboard.
        </p>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="mx-auto max-w-md px-4 py-20">
        <form
          onSubmit={handleSignIn}
          className="rounded-3xl border border-border bg-white p-8 shadow-sm"
        >
          <h1 className="text-xl font-bold text-obsidian">
            Admin Outreach Sign-In
          </h1>
          <p className="mt-2 text-sm text-muted">
            Enter your admin access key to view and schedule installer outreach.
          </p>
          <input
            type="password"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            placeholder="Admin access key"
            required
            className="mt-5 w-full rounded-xl border border-border px-4 py-2.5 text-sm outline-none focus:border-forest"
          />
          {error ? (
            <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="mt-4 w-full rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-obsidian disabled:opacity-60"
          >
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-forest"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Admin Console
            </Link>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-obsidian">
              Installer Outreach Log
            </h1>
            <p className="mt-1 text-sm text-muted">
              Queue staggered 24-hour claim emails and see exactly who received
              each message.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData(statusFilter)}
            disabled={loading || busy}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2 text-sm font-semibold text-obsidian hover:border-forest disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Eligible unclaimed", value: stats.eligibleInstallers, icon: Mail },
            { label: "Queued (24h)", value: stats.queued, icon: Clock },
            { label: "Sent", value: stats.sent, icon: Send },
            { label: "Replied", value: stats.replied, icon: CheckCircle2 },
            { label: "Failed", value: stats.failed, icon: XCircle },
          ].map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="rounded-2xl border border-border bg-white p-5"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-muted">
                <span>{label}</span>
                <Icon className="h-4 w-4 text-forest" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-obsidian">
                {value}
              </p>
            </div>
          ))}
        </div>

        <section className="mt-8 rounded-3xl border border-border bg-white p-6">
          <h2 className="text-base font-bold text-obsidian">
            Schedule Random Staggered Batch
          </h2>
          <p className="mt-1 text-xs text-muted">
            Emails are spread across your chosen window with random jitter
            inside each slot so they never send all at once. Replies go to{" "}
            <span className="font-semibold text-obsidian">
              support@evinstallconnect.com
            </span>
            .
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-4">
            <label className="text-xs font-semibold text-obsidian">
              City filter
              <select
                value={citySlug}
                onChange={(e) => setCitySlug(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm font-normal text-obsidian outline-none focus:border-forest"
              >
                <option value="">All UK cities</option>
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-obsidian">
              Batch size (max 30)
              <input
                type="number"
                min={1}
                max={30}
                value={batchLimit}
                onChange={(e) => setBatchLimit(Number(e.target.value) || 15)}
                className="mt-1.5 w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm font-normal text-obsidian outline-none focus:border-forest"
              />
            </label>

            <label className="text-xs font-semibold text-obsidian">
              Spread window (hours)
              <input
                type="number"
                min={1}
                max={72}
                value={windowHours}
                onChange={(e) => setWindowHours(Number(e.target.value) || 24)}
                className="mt-1.5 w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm font-normal text-obsidian outline-none focus:border-forest"
              />
            </label>

            <div className="flex items-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    {
                      action: "queue",
                      limit: batchLimit,
                      citySlug: citySlug || undefined,
                      windowHours,
                    },
                    (data) => {
                      const r = (data.result ?? {}) as {
                        queued?: number;
                        windowHours?: number;
                      };
                      return `Queued ${r.queued ?? 0} installers randomly across ${
                        r.windowHours ?? windowHours
                      } hours.`;
                    }
                  )
                }
                className="flex-1 rounded-xl bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-obsidian disabled:opacity-60"
              >
                Queue Batch
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  { action: "process", maxSend: 5 },
                  (data) => {
                    const r = (data.result ?? {}) as {
                      sent?: number;
                      failed?: number;
                      skipped?: number;
                    };
                    return `Processed due queue: ${r.sent ?? 0} sent, ${
                      r.skipped ?? 0
                    } skipped, ${r.failed ?? 0} failed.`;
                  }
                )
              }
              className="inline-flex items-center gap-2 rounded-xl border border-forest px-4 py-2 text-xs font-semibold text-forest hover:bg-forest hover:text-white disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              Send Due Emails Now
            </button>

            <button
              type="button"
              disabled={busy || stats.queued === 0}
              onClick={() =>
                void runAction(
                  { action: "cancel_queued" },
                  (data) => `Cleared ${String(data.deleted ?? 0)} queued emails.`
                )
              }
              className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Queued
            </button>
          </div>

          {message ? (
            <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
              {message}
            </p>
          ) : null}
          {error ? (
            <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700">
              {error}
            </p>
          ) : null}
        </section>

        <section className="mt-8 overflow-hidden rounded-3xl border border-border bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
            <h2 className="text-base font-bold text-obsidian">
              Outreach History ({emails.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {["all", "queued", "sent", "failed", "skipped"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                    statusFilter === s
                      ? "bg-forest text-white"
                      : "bg-canvas text-muted hover:text-obsidian"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-canvas/60 text-xs font-semibold text-muted">
                <tr>
                  <th className="px-6 py-3">Company</th>
                  <th className="px-6 py-3">To Email</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Scheduled</th>
                  <th className="px-6 py-3">Sent</th>
                  <th className="px-6 py-3">Replied</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {emails.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center text-sm text-muted"
                    >
                      No outreach emails yet. Queue a batch above to start.
                    </td>
                  </tr>
                ) : (
                  emails.map((row) => (
                    <tr key={row.id} className="hover:bg-canvas/40">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-obsidian">
                          {row.companyName}
                        </div>
                        <div className="text-xs text-muted">{row.cityName}</div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-ink">
                        {row.toEmail}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            STATUS_BADGE[row.status] ??
                            "border-border bg-canvas text-ink"
                          }`}
                        >
                          {row.status}
                        </span>
                        {row.errorMessage ? (
                          <div className="mt-1 max-w-[200px] truncate text-[11px] text-rose-600">
                            {row.errorMessage}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-6 py-4 text-xs tabular-nums text-muted">
                        {formatDateTime(row.scheduledFor)}
                      </td>
                      <td className="px-6 py-4 text-xs tabular-nums text-muted">
                        {formatDateTime(row.sentAt)}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              {
                                action: "toggle_replied",
                                id: row.id,
                                replied: !row.replied,
                              },
                              () => "Updated reply status."
                            )
                          }
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            row.replied
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-border bg-white text-muted hover:text-obsidian"
                          }`}
                        >
                          {row.replied ? "Replied" : "Mark replied"}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setPreviewRow(row)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-obsidian hover:text-forest"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Email
                          </button>
                          <Link
                            href={`/installers/${row.installerSlug}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
                          >
                            Listing
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                          {row.status === "queued" ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  { action: "skip", id: row.id },
                                  () => `Skipped ${row.companyName}.`
                                )
                              }
                              className="text-xs font-semibold text-muted hover:text-rose-600"
                            >
                              Skip
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {previewRow ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/50 p-4"
          onClick={() => setPreviewRow(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl border border-border bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Email Preview ({previewRow.status})
                </p>
                <h3 className="mt-1 text-lg font-bold text-obsidian">
                  {previewRow.subject}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRow(null)}
                className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-obsidian"
                aria-label="Close preview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-1.5 rounded-xl bg-canvas p-3 text-xs text-muted">
              <div>
                <span className="font-semibold text-obsidian">To:</span>{" "}
                <span className="font-mono text-ink">{previewRow.toEmail}</span>
              </div>
              <div>
                <span className="font-semibold text-obsidian">Reply-To:</span>{" "}
                support@evinstallconnect.com
              </div>
              <div>
                <span className="font-semibold text-obsidian">Scheduled:</span>{" "}
                {formatDateTime(previewRow.scheduledFor)}
              </div>
              {previewRow.sentAt ? (
                <div>
                  <span className="font-semibold text-obsidian">Sent:</span>{" "}
                  {formatDateTime(previewRow.sentAt)}
                </div>
              ) : null}
            </div>

            <pre className="mt-4 max-h-[55vh] overflow-y-auto whitespace-pre-wrap rounded-2xl border border-border bg-white p-4 font-sans text-sm leading-relaxed text-ink">
              {previewRow.previewText || "Email body unavailable."}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  );
}
