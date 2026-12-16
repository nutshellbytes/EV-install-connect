"use client";

import * as React from "react";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Globe,
  KeyRound,
  Layers,
  Monitor,
  Radio,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import type {
  AnalyticsBreakdownRow,
  AnalyticsDashboardPayload,
  AnalyticsKpi,
  AnalyticsRange,
  AnalyticsSeriesPoint,
  AnalyticsUnconfiguredPayload,
} from "@/lib/analytics/ga4-server";
import { cn } from "@/lib/utils/cn";

type ChartMetric = "visitors" | "pageViews" | "sessions";
type ChartStyle = "area" | "bar";

const ALLOW_SAMPLE_PREVIEW =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_DEMO_MODE === "true";

const RANGES: Array<{ id: AnalyticsRange; label: string; fullLabel: string }> = [
  { id: "24h", label: "24H", fullLabel: "Last 24 hours" },
  { id: "7d", label: "7D", fullLabel: "Last 7 days" },
  { id: "30d", label: "30D", fullLabel: "Last 30 days" },
  { id: "90d", label: "90D", fullLabel: "Last 90 days" },
];

const COUNTRY_FLAGS: Record<string, string> = {
  "united kingdom": "🇬🇧",
  uk: "🇬🇧",
  ireland: "🇮🇪",
  "united states": "🇺🇸",
  usa: "🇺🇸",
  germany: "🇩🇪",
  france: "🇫🇷",
  canada: "🇨🇦",
  australia: "🇦🇺",
  netherlands: "🇳🇱",
  spain: "🇪🇸",
  italy: "🇮🇹",
  india: "🇮🇳",
  bangladesh: "🇧🇩",
  sweden: "🇸🇪",
  norway: "🇳🇴",
  poland: "🇵🇱",
  singapore: "🇸🇬",
  japan: "🇯🇵",
  brazil: "🇧🇷",
  switzerland: "🇨🇭",
  belgium: "🇧🇪",
  portugal: "🇵🇹",
};

function getCountryFlag(country: string): string {
  return COUNTRY_FLAGS[country.trim().toLowerCase()] ?? "🌍";
}

function getSourceBadge(source: string): { letter: string; tone: string } {
  const s = source.trim().toLowerCase();
  if (s.includes("google")) return { letter: "G", tone: "bg-teal/15 text-brand" };
  if (s.includes("direct")) return { letter: "D", tone: "bg-obsidian text-aqua" };
  if (s.includes("bing")) return { letter: "B", tone: "bg-mint text-obsidian" };
  if (s.includes("linkedin")) return { letter: "in", tone: "bg-obsidian/90 text-white" };
  if (s.includes("facebook") || s.includes("meta")) return { letter: "f", tone: "bg-obsidian/80 text-white" };
  if (s.includes("twitter") || s === "x" || s.includes("t.co")) return { letter: "X", tone: "bg-obsidian text-white" };
  if (s.includes("github")) return { letter: "GH", tone: "bg-obsidian text-mint" };
  if (s.includes("youtube")) return { letter: "YT", tone: "bg-blush text-obsidian" };
  return {
    letter: (source.trim()[0] || "?").toUpperCase(),
    tone: "bg-canvas text-obsidian ring-1 ring-border",
  };
}

function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "0s";
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.round(totalSeconds % 60);
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString("en-GB");
}

function exportDashboardCsv(data: AnalyticsDashboardPayload) {
  const lines: string[] = [
    "Section,Label,PrimaryMetric,SecondaryMetric,SharePct",
    ...data.series.map(
      (s) => `TimeSeries,"${s.label}",${s.visitors},${s.pageViews},`
    ),
    ...data.pages.map(
      (r) => `Pages,"${r.label.replace(/"/g, '""')}",${r.visitors},${r.views ?? ""},${r.sharePct}%`
    ),
    ...data.referrers.map(
      (r) => `Referrers,"${r.label.replace(/"/g, '""')}",${r.visitors},${r.views ?? ""},${r.sharePct}%`
    ),
    ...data.countries.map(
      (r) => `Countries,"${r.label.replace(/"/g, '""')}",${r.visitors},,${r.sharePct}%`
    ),
    ...data.devices.map(
      (r) => `Devices,"${r.label.replace(/"/g, '""')}",${r.visitors},,${r.sharePct}%`
    ),
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `evinstallconnect-analytics-${data.range}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function DeltaPill({
  kpi,
  invertGood = false,
}: {
  kpi: AnalyticsKpi;
  invertGood?: boolean;
}) {
  if (kpi.deltaPct === null) {
    return (
      <span className="inline-flex items-center rounded-md bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted">
        —
      </span>
    );
  }
  const positive = kpi.deltaPct >= 0;
  const isGood = invertGood ? !positive : positive;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
        isGood ? "bg-mint/75 text-obsidian" : "bg-blush text-obsidian"
      )}
    >
      {positive ? (
        <ArrowUpRight className="h-2.5 w-2.5" aria-hidden="true" />
      ) : (
        <ArrowDownRight className="h-2.5 w-2.5" aria-hidden="true" />
      )}
      {positive ? "+" : ""}
      {kpi.deltaPct}%
    </span>
  );
}

/** Smooth interactive SVG Area / Bar chart inspired by Vercel Web Analytics */
function VercelTrafficChart({
  series,
  metric,
  chartStyle,
}: {
  series: AnalyticsSeriesPoint[];
  metric: ChartMetric;
  chartStyle: ChartStyle;
}) {
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);

  const width = 960;
  const height = 264;
  const padLeft = 46;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 32;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const values = series.map((p) => p[metric]);
  const rawMax = Math.max(0, ...values);
  const yMax = rawMax === 0 ? 10 : Math.ceil(rawMax * 1.18);

  const points = series.map((p, idx) => {
    const x =
      series.length <= 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (series.length - 1)) * innerW;
    const y = padTop + innerH - (p[metric] / yMax) * innerH;
    return { x, y, point: p };
  });

  const linePath = React.useMemo(() => {
    if (points.length === 0) return "";
    if (points.length === 1) {
      const p0 = points[0]!;
      return `M ${p0.x} ${p0.y}`;
    }
    let d = `M ${points[0]!.x.toFixed(1)} ${points[0]!.y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i]!;
      const p1 = points[i + 1]!;
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  }, [points]);

  const areaPath = React.useMemo(() => {
    if (points.length < 2) return "";
    const first = points[0]!;
    const last = points[points.length - 1]!;
    const baseline = padTop + innerH;
    return `${linePath} L ${last.x.toFixed(1)} ${baseline} L ${first.x.toFixed(1)} ${baseline} Z`;
  }, [linePath, points, innerH]);

  const yTicks = [0, Math.round(yMax / 3), Math.round((yMax * 2) / 3), yMax];
  const xStep = Math.max(1, Math.ceil(series.length / 8));
  const barWidth =
    points.length > 0
      ? Math.max(6, Math.min(28, (innerW / Math.max(points.length, 1)) * 0.62))
      : 12;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || points.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    let closest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < points.length; i++) {
      const dist = Math.abs(points[i]!.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        closest = i;
      }
    }
    setHoverIdx(closest);
  };

  const activePoint = hoverIdx !== null ? points[hoverIdx] ?? null : null;

  if (series.length === 0) {
    return (
      <div className="flex h-[250px] flex-col items-center justify-center gap-2 px-4 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-canvas text-teal ring-1 ring-border">
          <TrendingUp className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-xs font-bold text-obsidian">
          No historical data recorded in this window yet
        </p>
        <p className="max-w-md text-[11px] leading-relaxed text-muted">
          GA4 is connected and tracking. Realtime visitors appear within 30–60
          seconds, while historical trend charts populate as GA4 processes new
          sessions.
        </p>
      </div>
    );
  }

  return (
    <div className="relative px-2 pb-3 pt-1 sm:px-4">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
        className="h-[248px] w-full select-none overflow-visible"
        role="img"
        aria-label="Website traffic trend chart"
      >
        <defs>
          <linearGradient id="vercelTealFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0ABAB5" stopOpacity="0.26" />
            <stop offset="65%" stopColor="#56DFCF" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#0ABAB5" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="vercelBarFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0ABAB5" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#56DFCF" stopOpacity="0.55" />
          </linearGradient>
        </defs>

        {/* Horizontal dashed gridlines */}
        {yTicks.map((tick, idx) => {
          const y = padTop + innerH - (tick / yMax) * innerH;
          return (
            <g key={`${tick}-${idx}`}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#DCEAE6"
                strokeDasharray={tick === 0 ? undefined : "3 3"}
                strokeWidth="1"
              />
              <text
                x={padLeft - 10}
                y={y + 3.5}
                textAnchor="end"
                className="fill-muted font-mono text-[10px]"
              >
                {formatCompact(tick)}
              </text>
            </g>
          );
        })}

        {/* Area or Bar Geometry */}
        {chartStyle === "area" ? (
          <>
            {areaPath ? <path d={areaPath} fill="url(#vercelTealFill)" /> : null}
            <path
              d={linePath}
              fill="none"
              stroke="#0ABAB5"
              strokeWidth="2.25"
              strokeLinecap="round"
            />
          </>
        ) : (
          points.map((pt, idx) => {
            const baseline = padTop + innerH;
            const barH = Math.max(2, baseline - pt.y);
            const isHovered = hoverIdx === idx;
            return (
              <rect
                key={pt.point.key}
                x={pt.x - barWidth / 2}
                y={pt.y}
                width={barWidth}
                height={barH}
                rx="4"
                fill={isHovered ? "#051919" : "url(#vercelBarFill)"}
                className="transition-colors duration-150"
              />
            );
          })
        )}

        {/* X-Axis Labels */}
        {points.map((pt, idx) => {
          const show =
            idx === 0 || idx === points.length - 1 || idx % xStep === 0;
          if (!show) return null;
          return (
            <text
              key={pt.point.key}
              x={pt.x}
              y={height - 8}
              textAnchor={
                idx === 0
                  ? "start"
                  : idx === points.length - 1
                    ? "end"
                    : "middle"
              }
              className="fill-muted font-mono text-[10px]"
            >
              {pt.point.label}
            </text>
          );
        })}

        {/* Hover Crosshair & Active Point */}
        {activePoint ? (
          <g>
            <line
              x1={activePoint.x}
              x2={activePoint.x}
              y1={padTop}
              y2={padTop + innerH}
              stroke="#051919"
              strokeOpacity="0.22"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            {chartStyle === "area" ? (
              <>
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="9"
                  fill="#0ABAB5"
                  fillOpacity="0.18"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="4.5"
                  fill="#051919"
                  stroke="#56DFCF"
                  strokeWidth="2.25"
                />
              </>
            ) : null}
          </g>
        ) : null}
      </svg>

      {/* Floating Obsidian Tooltip */}
      {activePoint ? (
        <div
          className="pointer-events-none absolute top-3 z-20 w-[184px] rounded-xl border border-white/10 bg-obsidian px-3.5 py-2.5 text-xs text-white shadow-xl"
          style={{
            left: `clamp(12px, calc(${(activePoint.x / width) * 100}% - 92px), calc(100% - 196px))`,
          }}
        >
          <p className="font-mono text-[10px] font-bold tracking-wide text-aqua">
            {activePoint.point.label}
          </p>
          <div className="mt-1.5 space-y-1 tabular-nums">
            <div className="flex items-center justify-between gap-3">
              <span className="text-white/65">Visitors</span>
              <span className="font-bold">
                {activePoint.point.visitors.toLocaleString("en-GB")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-white/65">Page views</span>
              <span className="font-bold">
                {activePoint.point.pageViews.toLocaleString("en-GB")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-white/65">Sessions</span>
              <span className="font-bold">
                {activePoint.point.sessions.toLocaleString("en-GB")}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3 border-t border-white/10 pt-1 text-[10px]">
              <span className="text-white/55">Views / visitor</span>
              <span className="font-mono font-bold text-mint">
                {activePoint.point.visitors > 0
                  ? (activePoint.point.pageViews / activePoint.point.visitors).toFixed(1)
                  : "0.0"}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Vercel-style proportional horizontal bar breakdown table with search & expand */
function BreakdownCard({
  tabs,
  activeTab,
  onTabChange,
  rows,
  valueHeader = "Visitors",
  secondaryHeader,
  emptyText = "No data yet for this period.",
  linkPages = false,
  showDeviceIcons = false,
  showCountryFlags = false,
  showSourceBadges = false,
}: {
  tabs: Array<{ id: string; label: string }>;
  activeTab: string;
  onTabChange: (id: string) => void;
  rows: AnalyticsBreakdownRow[];
  valueHeader?: string;
  secondaryHeader?: string;
  emptyText?: string;
  linkPages?: boolean;
  showDeviceIcons?: boolean;
  showCountryFlags?: boolean;
  showSourceBadges?: boolean;
}) {
  const [query, setQuery] = React.useState("");
  const [showSearch, setShowSearch] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);

  React.useEffect(() => {
    setQuery("");
    setExpanded(false);
  }, [activeTab]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.label.toLowerCase().includes(q));
  }, [rows, query]);

  const maxVal = Math.max(1, ...rows.map((r) => r.visitors));
  const visibleRows = expanded ? filtered : filtered.slice(0, 7);

  const renderDeviceIcon = (label: string) => {
    const lower = label.toLowerCase();
    if (lower.includes("mobile")) {
      return <Smartphone className="h-3.5 w-3.5 shrink-0 text-brand" />;
    }
    if (lower.includes("tablet")) {
      return <Tablet className="h-3.5 w-3.5 shrink-0 text-brand" />;
    }
    return <Monitor className="h-3.5 w-3.5 shrink-0 text-brand" />;
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-white shadow-2xs">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-1">
          {tabs.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer",
                  active
                    ? "bg-obsidian text-white"
                    : "text-muted hover:bg-canvas hover:text-obsidian"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          {rows.length > 4 ? (
            <button
              type="button"
              onClick={() => {
                setShowSearch((prev) => !prev);
                if (showSearch) setQuery("");
              }}
              aria-label="Filter rows"
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-canvas hover:text-obsidian cursor-pointer",
                showSearch && "bg-canvas text-obsidian"
              )}
            >
              {showSearch ? (
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          ) : null}

          <div className="flex items-center gap-3 font-mono text-[10px] font-bold uppercase tracking-wider text-muted">
            {secondaryHeader ? (
              <span className="hidden sm:inline">{secondaryHeader}</span>
            ) : null}
            <span>{valueHeader}</span>
          </div>
        </div>
      </div>

      {/* Optional inline search */}
      {showSearch ? (
        <div className="border-b border-border bg-canvas/50 px-3 py-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter rows..."
              className="h-7 w-full rounded-lg border border-border bg-white pl-8 pr-3 text-xs text-obsidian outline-none focus:border-teal"
            />
          </div>
        </div>
      ) : null}

      {/* Rows */}
      <div className="flex-1 p-3">
        {visibleRows.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted">
            {query.trim() ? `No matches for "${query.trim()}".` : emptyText}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {visibleRows.map((row) => {
              const widthPct = Math.max(
                4,
                Math.round((row.visitors / maxVal) * 100)
              );
              const isInternalPath = linkPages && row.label.startsWith("/");
              const badge = showSourceBadges ? getSourceBadge(row.label) : null;

              return (
                <li
                  key={row.label}
                  className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-lg px-2.5 py-2 text-xs transition-colors"
                >
                  {/* Proportional Vercel-style fill bar */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 rounded-lg bg-mint/45 transition-all duration-300 group-hover:bg-mint/70"
                    style={{ width: `${widthPct}%` }}
                  />

                  <div className="relative z-10 flex min-w-0 items-center gap-2">
                    {showDeviceIcons ? renderDeviceIcon(row.label) : null}
                    {showCountryFlags ? (
                      <span className="shrink-0 text-sm leading-none" aria-hidden="true">
                        {getCountryFlag(row.label)}
                      </span>
                    ) : null}
                    {badge ? (
                      <span
                        className={cn(
                          "flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[9px] font-extrabold",
                          badge.tone
                        )}
                        aria-hidden="true"
                      >
                        {badge.letter}
                      </span>
                    ) : null}

                    {isInternalPath ? (
                      <a
                        href={row.label}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-w-0 items-center gap-1 truncate font-semibold text-obsidian hover:underline"
                      >
                        <span className="truncate font-mono text-[11px]">
                          {row.label}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-70" />
                      </a>
                    ) : (
                      <span className="truncate font-semibold capitalize text-obsidian">
                        {row.label}
                      </span>
                    )}
                  </div>

                  <div className="relative z-10 flex shrink-0 items-center gap-3 tabular-nums">
                    {secondaryHeader && row.views !== undefined ? (
                      <span className="hidden font-mono text-[11px] text-muted sm:inline">
                        {formatCompact(row.views)}
                      </span>
                    ) : null}
                    <span className="font-mono text-[10px] text-muted">
                      {row.sharePct}%
                    </span>
                    <span className="min-w-[2.75rem] text-right font-bold text-obsidian">
                      {formatCompact(row.visitors)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Expand / Collapse Footer */}
      {filtered.length > 7 ? (
        <div className="border-t border-border bg-canvas/35 px-4 py-2 text-center">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-[11px] font-bold text-brand hover:underline cursor-pointer"
          >
            {expanded
              ? "Show fewer rows"
              : `View all ${filtered.length} rows`}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Realistic sample preview so the user can inspect the full Vercel UI anytime */
function buildSamplePreview(range: AnalyticsRange): AnalyticsDashboardPayload {
  const days =
    range === "24h" ? 24 : range === "7d" ? 7 : range === "30d" ? 30 : 30;
  const series: AnalyticsSeriesPoint[] = Array.from({ length: days }, (_, i) => {
    const wave = Math.sin(i * 0.65) * 38 + Math.cos(i * 0.35) * 22;
    const visitors = Math.max(24, Math.round(142 + wave + i * 2.4));
    return {
      key: String(i),
      label:
        range === "24h"
          ? `${String(i).padStart(2, "0")}:00`
          : `Day ${i + 1}`,
      visitors,
      pageViews: Math.round(visitors * 2.65),
      sessions: Math.round(visitors * 1.18),
    };
  });

  return {
    ok: true,
    configured: true,
    range,
    generatedAt: new Date().toISOString(),
    propertyId: "570073223",
    measurementId: "G-BE559THYD6",
    realtime: {
      activeUsers: 7,
      activePages: [
        { path: "/", users: 3 },
        { path: "/installers", users: 2 },
        { path: "/cities/london", users: 1 },
        { path: "/get-quotes", users: 1 },
      ],
    },
    kpis: {
      visitors: { value: 1420, previous: 1180, deltaPct: 20 },
      pageViews: { value: 3680, previous: 3110, deltaPct: 18 },
      sessions: { value: 1690, previous: 1420, deltaPct: 19 },
      bounceRate: { value: 36, previous: 41, deltaPct: -12 },
      avgSessionDuration: { value: 148, previous: 132, deltaPct: 12 },
      newUsers: { value: 1120, previous: 940, deltaPct: 19 },
      engagementRate: { value: 64, previous: 59, deltaPct: 8 },
    },
    series,
    pages: [
      { label: "/", visitors: 480, views: 1120, sharePct: 34 },
      { label: "/installers", visitors: 342, views: 890, sharePct: 24 },
      { label: "/cities/london", visitors: 198, views: 460, sharePct: 14 },
      { label: "/get-quotes", visitors: 164, views: 340, sharePct: 12 },
      { label: "/cities/manchester", visitors: 112, views: 270, sharePct: 8 },
      { label: "/guides", visitors: 84, views: 210, sharePct: 6 },
      { label: "/register-installer", visitors: 52, views: 128, sharePct: 4 },
      { label: "/cities/birmingham", visitors: 44, views: 96, sharePct: 3 },
    ],
    landingPages: [
      { label: "/", visitors: 462, views: 520, sharePct: 36 },
      { label: "/cities/london", visitors: 188, views: 214, sharePct: 15 },
      { label: "/installers", visitors: 164, views: 198, sharePct: 14 },
      { label: "/cities/manchester", visitors: 104, views: 122, sharePct: 9 },
      { label: "/guides", visitors: 78, views: 92, sharePct: 7 },
    ],
    referrers: [
      { label: "google", visitors: 690, views: 810, sharePct: 49 },
      { label: "Direct / None", visitors: 412, views: 495, sharePct: 29 },
      { label: "bing", visitors: 148, views: 170, sharePct: 10 },
      { label: "linkedin.com", visitors: 96, views: 112, sharePct: 7 },
      { label: "x.com", visitors: 74, views: 88, sharePct: 5 },
    ],
    channels: [
      { label: "Organic Search", visitors: 838, views: 980, sharePct: 59 },
      { label: "Direct", visitors: 412, views: 495, sharePct: 29 },
      { label: "Organic Social", visitors: 114, views: 132, sharePct: 8 },
      { label: "Referral", visitors: 56, views: 68, sharePct: 4 },
    ],
    campaigns: [
      { label: "(organic / none)", visitors: 1080, views: 1260, sharePct: 76 },
      { label: "uk_ozev_grant_search", visitors: 194, views: 230, sharePct: 14 },
      { label: "london_home_charger", visitors: 146, views: 175, sharePct: 10 },
    ],
    countries: [
      { label: "United Kingdom", visitors: 1295, sharePct: 91 },
      { label: "Ireland", visitors: 54, sharePct: 4 },
      { label: "United States", visitors: 42, sharePct: 3 },
      { label: "Germany", visitors: 29, sharePct: 2 },
    ],
    cities: [
      { label: "London", visitors: 412, sharePct: 29 },
      { label: "Manchester", visitors: 198, sharePct: 14 },
      { label: "Birmingham", visitors: 154, sharePct: 11 },
      { label: "Leeds", visitors: 118, sharePct: 8 },
      { label: "Bristol", visitors: 96, sharePct: 7 },
      { label: "Edinburgh", visitors: 74, sharePct: 5 },
    ],
    devices: [
      { label: "mobile", visitors: 824, sharePct: 58 },
      { label: "desktop", visitors: 539, sharePct: 38 },
      { label: "tablet", visitors: 57, sharePct: 4 },
    ],
    browsers: [
      { label: "Chrome", visitors: 795, sharePct: 56 },
      { label: "Safari", visitors: 440, sharePct: 31 },
      { label: "Edge", visitors: 128, sharePct: 9 },
      { label: "Firefox", visitors: 57, sharePct: 4 },
    ],
    operatingSystems: [
      { label: "iOS", visitors: 511, sharePct: 36 },
      { label: "Windows", visitors: 383, sharePct: 27 },
      { label: "Android", visitors: 312, sharePct: 22 },
      { label: "Macintosh", visitors: 214, sharePct: 15 },
    ],
    events: [
      { label: "page_view", visitors: 3680, views: 1420, sharePct: 74 },
      { label: "outbound_website_click", visitors: 186, views: 142, sharePct: 12 },
      { label: "contact_phone_click", visitors: 94, views: 78, sharePct: 8 },
      { label: "contact_email_click", visitors: 48, views: 41, sharePct: 6 },
    ],
  };
}

export function WebAnalyticsDashboard() {
  const [range, setRange] = React.useState<AnalyticsRange>("7d");
  const [metric, setMetric] = React.useState<ChartMetric>("visitors");
  const [chartStyle, setChartStyle] = React.useState<ChartStyle>("area");
  const [autoRefresh, setAutoRefresh] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [liveData, setLiveData] = React.useState<
    AnalyticsDashboardPayload | AnalyticsUnconfiguredPayload | null
  >(null);
  const [previewSample, setPreviewSample] = React.useState(false);

  const [pagesTab, setPagesTab] = React.useState("pages");
  const [referrerTab, setReferrerTab] = React.useState("referrers");
  const [geoTab, setGeoTab] = React.useState("countries");
  const [techTab, setTechTab] = React.useState("devices");

  const loadAnalytics = React.useCallback(
    async (targetRange: AnalyticsRange, silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/admin/analytics?range=${targetRange}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const json = (await res.json()) as
          | AnalyticsDashboardPayload
          | AnalyticsUnconfiguredPayload
          | { ok: false; error?: string };

        if (!res.ok || !json.ok) {
          throw new Error(
            "error" in json && json.error
              ? json.error
              : `Analytics request failed (HTTP ${res.status}).`
          );
        }
        setLiveData(json);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to connect to Google Analytics Data API."
        );
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  React.useEffect(() => {
    void loadAnalytics(range);
  }, [range, loadAnalytics]);

  // Live 30s auto-refresh when enabled
  React.useEffect(() => {
    if (!autoRefresh || previewSample) return;
    const id = window.setInterval(() => {
      void loadAnalytics(range, true);
    }, 30_000);
    return () => window.clearInterval(id);
  }, [autoRefresh, previewSample, range, loadAnalytics]);

  const unconfigured = liveData && !liveData.configured ? liveData : null;

  const activeData: AnalyticsDashboardPayload | null =
    ALLOW_SAMPLE_PREVIEW && previewSample
      ? buildSamplePreview(range)
      : liveData && liveData.configured
        ? liveData
        : null;

  const isBrandNewEmptyLive =
    !(ALLOW_SAMPLE_PREVIEW && previewSample) &&
    Boolean(liveData && liveData.configured) &&
    activeData !== null &&
    activeData.kpis.visitors.value === 0 &&
    activeData.kpis.pageViews.value === 0;

  // Derived chart summary stats
  const chartStats = React.useMemo(() => {
    if (!activeData || activeData.series.length === 0) {
      return { peak: 0, peakLabel: "—", avg: 0 };
    }
    let peak = -1;
    let peakLabel = "—";
    let sum = 0;
    for (const pt of activeData.series) {
      const val = pt[metric];
      sum += val;
      if (val > peak) {
        peak = val;
        peakLabel = pt.label;
      }
    }
    return {
      peak: Math.max(0, peak),
      peakLabel,
      avg: Math.round(sum / activeData.series.length),
    };
  }, [activeData, metric]);

  const rangeMeta = RANGES.find((r) => r.id === range) ?? RANGES[1]!;

  return (
    <div className="space-y-5">
      {/* Vercel-Style Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Realtime Online Pill */}
          {activeData ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-bold text-obsidian shadow-2xs">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-teal" />
              </span>
              <span className="tabular-nums">
                {activeData.realtime.activeUsers} online now
              </span>
            </span>
          ) : null}

          {/* GA4 Property Pill */}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-muted">
            <Activity className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
            <span>
              GA4{" "}
              <strong className="text-obsidian">
                {liveData?.propertyId || "Not set"}
              </strong>
            </span>
          </span>

          {liveData?.measurementId ? (
            <span className="hidden rounded-full bg-mint/60 px-2.5 py-1 font-mono text-[11px] font-bold text-obsidian md:inline-flex">
              {liveData.measurementId}
            </span>
          ) : null}

          {previewSample ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-blush px-2.5 py-1 font-mono text-[10px] font-bold text-obsidian">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Sample preview
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Range Switcher */}
          <div
            role="group"
            aria-label="Analytics time range"
            className="inline-flex rounded-lg border border-border bg-white p-0.5 shadow-2xs"
          >
            {RANGES.map((item) => {
              const active = item.id === range;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRange(item.id)}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-mono text-xs font-bold transition-colors cursor-pointer",
                    active
                      ? "bg-obsidian text-white"
                      : "text-muted hover:text-obsidian"
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Live Auto-Refresh Toggle */}
          <button
            type="button"
            onClick={() => setAutoRefresh((prev) => !prev)}
            title="Auto-refresh every 30 seconds"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer",
              autoRefresh && !previewSample
                ? "border-teal/40 bg-mint/35 text-obsidian"
                : "border-border bg-white text-muted hover:text-obsidian"
            )}
          >
            <Radio className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
            <span className="hidden sm:inline">Live</span>
          </button>

          {/* Preview Sample Toggle (hidden in production) */}
          {ALLOW_SAMPLE_PREVIEW ? (
            <button
              type="button"
              onClick={() => setPreviewSample((prev) => !prev)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer",
                previewSample
                  ? "border-obsidian bg-obsidian text-white"
                  : "border-border bg-white text-obsidian hover:bg-canvas"
              )}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {previewSample ? "Live GA4" : "Preview"}
              </span>
            </button>
          ) : null}

          {/* Export CSV */}
          {activeData ? (
            <button
              type="button"
              onClick={() => exportDashboardCsv(activeData)}
              title="Export current view as CSV"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-obsidian hover:bg-canvas cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
              <span className="hidden md:inline">CSV</span>
            </button>
          ) : null}

          {/* Manual Refresh */}
          <button
            type="button"
            onClick={() => void loadAnalytics(range)}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-obsidian hover:bg-canvas disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5 text-teal", loading && "animate-spin")}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Missing OAuth Env Setup Status Card */}
      {unconfigured ? (
        <div className="rounded-xl border border-border bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-obsidian text-aqua">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-obsidian">
                  Connect Google Analytics 4 OAuth credentials to stream live data
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Add your GA4 Property ID and Google OAuth 2.0 credentials
                  (<code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>,
                  and <code>GOOGLE_REFRESH_TOKEN</code>) to <code>.env</code> and
                  restart the server.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPreviewSample((prev) => !prev)}
              className="shrink-0 rounded-full border border-border-strong bg-canvas px-4 py-2 text-xs font-bold text-obsidian hover:border-obsidian cursor-pointer"
            >
              {previewSample ? "Hide sample preview" : "Preview dashboard layout"}
            </button>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                key: "GA4_PROPERTY_ID",
                ok: Boolean(unconfigured.propertyId),
                value: unconfigured.propertyId || "Required in .env",
              },
              {
                key: "GOOGLE_CLIENT_ID",
                ok: unconfigured.hasClientId,
                value: unconfigured.hasClientId ? "Configured" : "Required in .env",
              },
              {
                key: "GOOGLE_CLIENT_SECRET",
                ok: unconfigured.hasClientSecret,
                value: unconfigured.hasClientSecret ? "Configured" : "Required in .env",
              },
              {
                key: "GOOGLE_REFRESH_TOKEN",
                ok: unconfigured.hasRefreshToken,
                value: unconfigured.hasRefreshToken ? "Configured" : "Required in .env",
              },
            ].map((item) => (
              <div
                key={item.key}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs",
                  item.ok
                    ? "border-teal/30 bg-mint/30 text-obsidian"
                    : "border-red-200 bg-blush/80 text-obsidian"
                )}
              >
                {item.ok ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-teal"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="h-4 w-4 shrink-0 text-red-700"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <p className="truncate font-mono text-[10px] font-bold">
                    {item.key}
                  </p>
                  <p className="truncate text-[11px] opacity-75">{item.value}</p>
                </div>
              </div>
            ))}
          </div>

          <pre className="mt-4 overflow-x-auto rounded-lg bg-obsidian p-3.5 font-mono text-[11px] text-mint">
{`# Add to .env:
GA4_PROPERTY_ID=570073223
GOOGLE_CLIENT_ID="YOUR_CLIENT_ID"
GOOGLE_CLIENT_SECRET="YOUR_CLIENT_SECRET"
GOOGLE_REFRESH_TOKEN="YOUR_REFRESH_TOKEN"`}
          </pre>
        </div>
      ) : null}

      {/* Live 30-Min Realtime Fallback Info Strip */}
      {!previewSample && activeData?.dataMode === "realtime_fallback" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal/30 bg-mint/25 px-4 py-3 text-xs text-obsidian">
          <div className="flex items-center gap-2.5">
            <Radio className="h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
            <p>
              <strong>Live 30-minute Realtime stream active</strong> — displaying
              live visitors, page views, countries, cities, devices &amp; events.
              Full historical {rangeMeta.label} reports &amp; referrers populate
              automatically once GA4 completes its first 12–24h batch sync.
            </p>
          </div>
        </div>
      ) : null}

      {/* Brand-New Connected Property Info Strip */}
      {isBrandNewEmptyLive ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal/30 bg-mint/25 px-4 py-3 text-xs text-obsidian">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
            <p>
              <strong>GA4 Property {activeData.propertyId} connected &amp; live.</strong>{" "}
              Realtime visitors appear within ~30s, and historical charts populate
              automatically as GA4 processes incoming traffic.
            </p>
          </div>
          {ALLOW_SAMPLE_PREVIEW ? (
            <button
              type="button"
              onClick={() => setPreviewSample(true)}
              className="shrink-0 rounded-full bg-obsidian px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-brand cursor-pointer"
            >
              Preview with sample data
            </button>
          ) : null}
        </div>
      ) : null}

      {/* API Error Alert */}
      {error ? (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Google Analytics Data API error</p>
            <p className="mt-0.5 leading-relaxed">{error}</p>
          </div>
        </div>
      ) : null}

      {/* Loading Skeleton */}
      {loading && !activeData && !unconfigured ? (
        <div className="space-y-4">
          <div className="h-[360px] animate-pulse rounded-xl border border-border bg-white p-6" />
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-[280px] animate-pulse rounded-xl border border-border bg-white" />
            <div className="h-[280px] animate-pulse rounded-xl border border-border bg-white" />
          </div>
        </div>
      ) : null}

      {/* MAIN VERCEL-STYLE ANALYTICS DASHBOARD */}
      {activeData ? (
        <>
          {/* Unified 5-KPI Metric Header + Interactive Chart Card */}
          <div className="overflow-hidden rounded-xl border border-border bg-white shadow-2xs">
            {/* 5 KPI Columns (3 clickable chart selectors + 2 engagement KPIs) */}
            <div className="grid grid-cols-2 divide-x divide-y divide-border border-b border-border lg:grid-cols-5 lg:divide-y-0">
              {(
                [
                  {
                    id: "visitors" as const,
                    label: "Visitors",
                    value: formatCompact(activeData.kpis.visitors.value),
                    prevText: `vs ${formatCompact(activeData.kpis.visitors.previous)} prev`,
                    kpi: activeData.kpis.visitors,
                    clickable: true,
                  },
                  {
                    id: "pageViews" as const,
                    label: "Page Views",
                    value: formatCompact(activeData.kpis.pageViews.value),
                    prevText: `vs ${formatCompact(activeData.kpis.pageViews.previous)} prev`,
                    kpi: activeData.kpis.pageViews,
                    clickable: true,
                  },
                  {
                    id: "sessions" as const,
                    label: "Sessions",
                    value: formatCompact(activeData.kpis.sessions.value),
                    prevText: `vs ${formatCompact(activeData.kpis.sessions.previous)} prev`,
                    kpi: activeData.kpis.sessions,
                    clickable: true,
                  },
                  {
                    id: "bounce" as const,
                    label: "Bounce Rate",
                    value: `${activeData.kpis.bounceRate.value}%`,
                    prevText: `vs ${activeData.kpis.bounceRate.previous}% prev`,
                    kpi: activeData.kpis.bounceRate,
                    invertGood: true,
                    clickable: false,
                  },
                  {
                    id: "duration" as const,
                    label: "Avg. Duration",
                    value: formatDuration(
                      activeData.kpis.avgSessionDuration.value
                    ),
                    prevText: `vs ${formatDuration(activeData.kpis.avgSessionDuration.previous)} prev`,
                    kpi: activeData.kpis.avgSessionDuration,
                    clickable: false,
                  },
                ] as const
              ).map((col, idx) => {
                const isSelected = col.clickable && metric === col.id;
                const Wrapper = col.clickable ? "button" : "div";
                return (
                  <Wrapper
                    key={col.label}
                    {...(col.clickable
                      ? {
                          type: "button" as const,
                          onClick: () => setMetric(col.id as ChartMetric),
                        }
                      : {})}
                    className={cn(
                      "relative px-4 py-4 text-left transition-colors sm:px-5",
                      idx === 4 && "col-span-2 lg:col-span-1",
                      col.clickable && "cursor-pointer hover:bg-canvas/70",
                      isSelected && "bg-canvas/55"
                    )}
                  >
                    {isSelected ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2.5px] bg-teal"
                      />
                    ) : null}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-muted">
                        {col.label}
                      </span>
                      <DeltaPill
                        kpi={col.kpi}
                        invertGood={"invertGood" in col && col.invertGood}
                      />
                    </div>
                    <p className="mt-2 font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-obsidian tabular-nums sm:text-[28px]">
                      {col.value}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-muted tabular-nums">
                      {col.prevText}
                    </p>
                  </Wrapper>
                );
              })}
            </div>

            {/* Chart Sub-Toolbar: Period info + Peak/Avg stats + Area/Bar switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-canvas/35 px-4 py-2 text-xs sm:px-5">
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1.5 font-semibold text-obsidian">
                  <span className="h-2 w-2 rounded-full bg-teal" aria-hidden="true" />
                  {metric === "visitors"
                    ? "Unique Visitors"
                    : metric === "pageViews"
                      ? "Page Views"
                      : "Sessions"}
                </span>
                <span className="hidden text-border sm:inline">•</span>
                <span className="hidden sm:inline">{rangeMeta.fullLabel}</span>
                <span className="hidden text-border md:inline">•</span>
                <span className="hidden font-mono tabular-nums md:inline">
                  Peak:{" "}
                  <strong className="text-obsidian">
                    {formatCompact(chartStats.peak)}
                  </strong>{" "}
                  ({chartStats.peakLabel})
                </span>
                <span className="hidden font-mono tabular-nums lg:inline">
                  Avg:{" "}
                  <strong className="text-obsidian">
                    {formatCompact(chartStats.avg)}
                  </strong>
                </span>
              </div>

              {/* Area / Bar Switcher */}
              <div className="inline-flex rounded-md border border-border bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setChartStyle("area")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer",
                    chartStyle === "area"
                      ? "bg-obsidian text-white"
                      : "text-muted hover:text-obsidian"
                  )}
                >
                  <TrendingUp className="h-3 w-3" aria-hidden="true" />
                  Area
                </button>
                <button
                  type="button"
                  onClick={() => setChartStyle("bar")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer",
                    chartStyle === "bar"
                      ? "bg-obsidian text-white"
                      : "text-muted hover:text-obsidian"
                  )}
                >
                  <BarChart3 className="h-3 w-3" aria-hidden="true" />
                  Bars
                </button>
              </div>
            </div>

            {/* Interactive SVG Area / Bar Chart */}
            <VercelTrafficChart
              series={activeData.series}
              metric={metric}
              chartStyle={chartStyle}
            />

            {/* Secondary Engagement Insights Strip */}
            <div className="grid grid-cols-2 divide-x divide-y divide-border border-t border-border bg-canvas/35 text-xs sm:grid-cols-4 sm:divide-y-0">
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                  <Users className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  New Visitors
                </span>
                <span className="font-mono text-xs font-bold text-obsidian tabular-nums">
                  {formatCompact(activeData.kpis.newUsers.value)}{" "}
                  <span className="text-[10px] font-normal text-muted">
                    (
                    {activeData.kpis.visitors.value > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (activeData.kpis.newUsers.value /
                              activeData.kpis.visitors.value) *
                              100
                          )
                        )
                      : 0}
                    %)
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                  <Layers className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  Views / Session
                </span>
                <span className="font-mono text-xs font-bold text-obsidian tabular-nums">
                  {activeData.kpis.sessions.value > 0
                    ? (
                        activeData.kpis.pageViews.value /
                        activeData.kpis.sessions.value
                      ).toFixed(2)
                    : "0.00"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                  <Activity className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  Engagement
                </span>
                <span className="font-mono text-xs font-bold text-obsidian tabular-nums">
                  {activeData.kpis.engagementRate.value}%
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                  <Globe className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                  Top Country
                </span>
                <span className="truncate font-mono text-xs font-bold text-obsidian">
                  {activeData.countries[0]
                    ? `${getCountryFlag(activeData.countries[0].label)} ${activeData.countries[0].label}`
                    : "—"}
                </span>
              </div>
            </div>
          </div>

          {/* Acquisition Channel Mix + Lead Conversion Events Row */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Acquisition Channels Stacked Distribution */}
            <div className="rounded-xl border border-border bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-obsidian">
                  Acquisition Channels
                </h3>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Traffic mix
                </span>
              </div>

              {(activeData.channels?.length ?? 0) > 0 ? (
                <>
                  <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-canvas">
                    {activeData.channels.slice(0, 5).map((ch, idx) => {
                      const colors = [
                        "bg-obsidian",
                        "bg-teal",
                        "bg-aqua",
                        "bg-mint",
                        "bg-blush",
                      ];
                      return (
                        <div
                          key={ch.label}
                          style={{ width: `${Math.max(4, ch.sharePct)}%` }}
                          className={cn(
                            "h-full transition-all duration-300",
                            colors[idx % colors.length]
                          )}
                          title={`${ch.label}: ${ch.sharePct}% (${ch.visitors} visitors)`}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs">
                    {activeData.channels.slice(0, 5).map((ch, idx) => {
                      const dots = [
                        "bg-obsidian",
                        "bg-teal",
                        "bg-aqua",
                        "bg-mint",
                        "bg-blush",
                      ];
                      return (
                        <span
                          key={ch.label}
                          className="inline-flex items-center gap-1.5"
                        >
                          <span
                            className={cn(
                              "h-2 w-2 rounded-full",
                              dots[idx % dots.length]
                            )}
                            aria-hidden="true"
                          />
                          <span className="font-semibold text-obsidian">
                            {ch.label}
                          </span>
                          <span className="font-mono text-[11px] text-muted tabular-nums">
                            {ch.sharePct}%
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </>
              ) : (
                <p className="mt-3 text-xs text-muted">
                  Channel distribution (Organic Search, Direct, Referral, Social)
                  will appear as sessions are recorded.
                </p>
              )}
            </div>

            {/* Lead & Outbound Conversion Events */}
            <div className="rounded-xl border border-border bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-obsidian">
                  Lead &amp; Outbound Interactions
                </h3>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                  GA4 Events
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  {
                    event: "outbound_website_click",
                    label: "Website clicks",
                  },
                  {
                    event: "contact_phone_click",
                    label: "Phone taps",
                  },
                  {
                    event: "contact_email_click",
                    label: "Email taps",
                  },
                  {
                    event: "quote_request_submit",
                    label: "Quote submits",
                  },
                ].map((goal) => {
                  const found = activeData.events.find(
                    (e) => e.label === goal.event
                  );
                  return (
                    <div
                      key={goal.event}
                      className="rounded-lg border border-border bg-canvas/60 px-3 py-2"
                    >
                      <p className="truncate text-[10px] font-semibold text-muted">
                        {goal.label}
                      </p>
                      <p className="mt-1 font-[family-name:var(--font-display)] text-lg font-bold text-obsidian tabular-nums">
                        {formatCompact(found?.visitors ?? 0)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2x2 Vercel-Style Detailed Breakdown Grid */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* 1. Pages, Landing Pages & Custom Events */}
            <BreakdownCard
              tabs={[
                { id: "pages", label: "Pages" },
                { id: "landing", label: "Landing" },
                { id: "events", label: "Events" },
              ]}
              activeTab={pagesTab}
              onTabChange={setPagesTab}
              rows={
                pagesTab === "pages"
                  ? activeData.pages
                  : pagesTab === "landing"
                    ? activeData.landingPages
                    : activeData.events
              }
              valueHeader={pagesTab === "events" ? "Count" : "Visitors"}
              secondaryHeader={
                pagesTab === "pages"
                  ? "Views"
                  : pagesTab === "landing"
                    ? "Sessions"
                    : "Users"
              }
              linkPages={pagesTab !== "events"}
            />

            {/* 2. Referrers, Channels & UTM Campaigns */}
            <BreakdownCard
              tabs={[
                { id: "referrers", label: "Referrers" },
                { id: "channels", label: "Channels" },
                { id: "campaigns", label: "Campaigns" },
              ]}
              activeTab={referrerTab}
              onTabChange={setReferrerTab}
              rows={
                referrerTab === "referrers"
                  ? activeData.referrers
                  : referrerTab === "channels"
                    ? activeData.channels ?? []
                    : activeData.campaigns
              }
              valueHeader="Visitors"
              secondaryHeader="Sessions"
              showSourceBadges={referrerTab === "referrers"}
            />

            {/* 3. Geography: Countries (with flags) & Cities */}
            <BreakdownCard
              tabs={[
                { id: "countries", label: "Countries" },
                { id: "cities", label: "Cities" },
              ]}
              activeTab={geoTab}
              onTabChange={setGeoTab}
              rows={
                geoTab === "countries"
                  ? activeData.countries
                  : activeData.cities
              }
              valueHeader="Visitors"
              showCountryFlags={geoTab === "countries"}
            />

            {/* 4. Devices, Browsers & Operating Systems */}
            <BreakdownCard
              tabs={[
                { id: "devices", label: "Devices" },
                { id: "browsers", label: "Browsers" },
                { id: "os", label: "OS" },
              ]}
              activeTab={techTab}
              onTabChange={setTechTab}
              rows={
                techTab === "devices"
                  ? activeData.devices
                  : techTab === "browsers"
                    ? activeData.browsers
                    : activeData.operatingSystems
              }
              valueHeader="Visitors"
              showDeviceIcons={techTab === "devices"}
            />
          </div>

          {/* Dedicated Realtime Monitor Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white px-5 py-3.5 text-xs shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 font-bold text-obsidian">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-teal" />
                </span>
                Realtime ({activeData.realtime.activeUsers} active):
              </span>

              {activeData.realtime.activePages.length > 0 ? (
                activeData.realtime.activePages.map((p) => (
                  <span
                    key={p.path}
                    className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-2.5 py-1 font-mono text-[11px] font-semibold text-obsidian ring-1 ring-border"
                  >
                    <span>{p.path}</span>
                    <span className="rounded-full bg-mint px-1.5 text-[10px] font-bold tabular-nums">
                      {p.users}
                    </span>
                  </span>
                ))
              ) : (
                <span className="text-muted">
                  No active visitors right now — open your site in a new tab to
                  verify live tracking.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px] text-muted tabular-nums">
              {autoRefresh && !previewSample ? (
                <span className="rounded bg-mint/50 px-1.5 py-0.5 font-bold text-obsidian">
                  30s auto-sync
                </span>
              ) : null}
              <span>
                Updated{" "}
                {new Date(activeData.generatedAt).toLocaleTimeString("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </span>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
