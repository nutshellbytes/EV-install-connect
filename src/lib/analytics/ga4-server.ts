/**
 * Zero-dependency Google Analytics 4 Data API (v1beta) client.
 * Authenticates via OAuth 2.0 Refresh Token (standard Web Fetch) so it runs identically
 * on Node.js (`next dev` / `next start`) and Cloudflare Workers (`vinext`).
 */

export type AnalyticsRange = "24h" | "7d" | "30d" | "90d";

export interface AnalyticsKpi {
  value: number;
  previous: number;
  deltaPct: number | null;
}

export interface AnalyticsSeriesPoint {
  key: string;
  label: string;
  visitors: number;
  pageViews: number;
  sessions: number;
}

export interface AnalyticsBreakdownRow {
  label: string;
  secondary?: string;
  visitors: number;
  views?: number;
  sharePct: number;
}

export interface AnalyticsDashboardPayload {
  ok: true;
  configured: true;
  range: AnalyticsRange;
  dataMode?: "historical" | "realtime_fallback";
  generatedAt: string;
  propertyId: string;
  measurementId: string;
  realtime: {
    activeUsers: number;
    activePages: Array<{ path: string; users: number }>;
  };
  kpis: {
    visitors: AnalyticsKpi;
    pageViews: AnalyticsKpi;
    sessions: AnalyticsKpi;
    bounceRate: AnalyticsKpi;
    avgSessionDuration: AnalyticsKpi;
    newUsers: AnalyticsKpi;
    engagementRate: AnalyticsKpi;
  };
  series: AnalyticsSeriesPoint[];
  pages: AnalyticsBreakdownRow[];
  landingPages: AnalyticsBreakdownRow[];
  referrers: AnalyticsBreakdownRow[];
  channels: AnalyticsBreakdownRow[];
  campaigns: AnalyticsBreakdownRow[];
  countries: AnalyticsBreakdownRow[];
  cities: AnalyticsBreakdownRow[];
  devices: AnalyticsBreakdownRow[];
  browsers: AnalyticsBreakdownRow[];
  operatingSystems: AnalyticsBreakdownRow[];
  events: AnalyticsBreakdownRow[];
}

export interface AnalyticsUnconfiguredPayload {
  ok: true;
  configured: false;
  range: AnalyticsRange;
  propertyId: string;
  measurementId: string;
  hasClientId: boolean;
  hasClientSecret: boolean;
  hasRefreshToken: boolean;
  missing: string[];
}

interface Ga4RunReportResponse {
  rows?: Array<{
    dimensionValues?: Array<{ value?: string }>;
    metricValues?: Array<{ value?: string }>;
  }>;
  totals?: Array<{
    metricValues?: Array<{ value?: string }>;
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

interface TokenCacheEntry {
  token: string;
  expiresAtMs: number;
  cacheKey: string;
}

let cachedToken: TokenCacheEntry | null = null;

function stripQuotes(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}

function isCloudflareWorkersRuntime(): boolean {
  return (
    typeof navigator !== "undefined" &&
    navigator.userAgent === "Cloudflare-Workers"
  );
}

async function readWorkersEnvMap(): Promise<Record<string, unknown>> {
  if (!isCloudflareWorkersRuntime()) return {};
  try {
    const cfWorkers = (await import(
      /* webpackIgnore: true */ "cloudflare:workers"
    )) as { env?: Record<string, unknown> };
    return cfWorkers?.env ?? {};
  } catch {
    return {};
  }
}

function pickEnv(
  workersEnv: Record<string, unknown>,
  key: string
): string {
  const fromProcess = process.env[key];
  if (typeof fromProcess === "string" && fromProcess.trim()) {
    return stripQuotes(fromProcess);
  }
  const fromWorkers = workersEnv[key];
  if (typeof fromWorkers === "string" && fromWorkers.trim()) {
    return stripQuotes(fromWorkers);
  }
  return "";
}

async function readGa4Config() {
  const workersEnv = await readWorkersEnvMap();
  const propertyId = pickEnv(workersEnv, "GA4_PROPERTY_ID");
  const clientId = pickEnv(workersEnv, "GOOGLE_CLIENT_ID");
  const clientSecret = pickEnv(workersEnv, "GOOGLE_CLIENT_SECRET");
  const refreshToken = pickEnv(workersEnv, "GOOGLE_REFRESH_TOKEN");
  const measurementId = pickEnv(workersEnv, "NEXT_PUBLIC_GA_MEASUREMENT_ID");

  const missing: string[] = [];
  if (!propertyId) missing.push("GA4_PROPERTY_ID");
  if (!clientId) missing.push("GOOGLE_CLIENT_ID");
  if (!clientSecret) missing.push("GOOGLE_CLIENT_SECRET");
  if (!refreshToken) missing.push("GOOGLE_REFRESH_TOKEN");

  return {
    propertyId,
    clientId,
    clientSecret,
    refreshToken,
    measurementId,
    missing,
  };
}

async function getGoogleAccessToken(
  clientId: string,
  clientSecret: string,
  refreshToken: string
): Promise<string> {
  const nowMs = Date.now();
  const cacheKey = `${clientId}:${refreshToken.slice(0, 24)}`;
  if (
    cachedToken &&
    cachedToken.cacheKey === cacheKey &&
    cachedToken.expiresAtMs > nowMs + 60_000
  ) {
    return cachedToken.token;
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(
      tokenJson.error_description ||
        tokenJson.error ||
        `Google OAuth 2.0 refresh token exchange failed (HTTP ${tokenRes.status}).`
    );
  }

  const ttlSec = typeof tokenJson.expires_in === "number" ? tokenJson.expires_in : 3600;
  cachedToken = {
    token: tokenJson.access_token,
    expiresAtMs: nowMs + ttlSec * 1000,
    cacheKey,
  };

  return tokenJson.access_token;
}

async function runGa4Endpoint(
  propertyId: string,
  accessToken: string,
  endpoint: "runReport" | "runRealtimeReport",
  body: Record<string, unknown>
): Promise<Ga4RunReportResponse> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:${endpoint}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );

  const json = (await res.json()) as Ga4RunReportResponse;
  if (!res.ok) {
    const msg =
      json.error?.message ||
      `GA4 Data API ${endpoint} failed with status ${res.status}.`;
    throw new Error(msg);
  }
  return json;
}

function getDateRanges(range: AnalyticsRange): {
  current: { startDate: string; endDate: string };
  previous: { startDate: string; endDate: string };
  timeDimension: "dateHour" | "date";
} {
  switch (range) {
    case "24h":
      return {
        current: { startDate: "1daysAgo", endDate: "today" },
        previous: { startDate: "3daysAgo", endDate: "2daysAgo" },
        timeDimension: "dateHour",
      };
    case "30d":
      return {
        current: { startDate: "29daysAgo", endDate: "today" },
        previous: { startDate: "59daysAgo", endDate: "30daysAgo" },
        timeDimension: "date",
      };
    case "90d":
      return {
        current: { startDate: "89daysAgo", endDate: "today" },
        previous: { startDate: "179daysAgo", endDate: "90daysAgo" },
        timeDimension: "date",
      };
    case "7d":
    default:
      return {
        current: { startDate: "6daysAgo", endDate: "today" },
        previous: { startDate: "13daysAgo", endDate: "7daysAgo" },
        timeDimension: "date",
      };
  }
}

function toNum(val: string | undefined): number {
  const parsed = Number(val ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function buildKpi(current: number, previous: number): AnalyticsKpi {
  if (previous <= 0) {
    return {
      value: current,
      previous,
      deltaPct: current > 0 ? 100 : null,
    };
  }
  const deltaPct = Math.round(((current - previous) / previous) * 100);
  return { value: current, previous, deltaPct };
}

function formatSeriesLabel(raw: string, isHourly: boolean): string {
  if (isHourly && raw.length >= 10) {
    const hh = raw.slice(8, 10);
    return `${hh}:00`;
  }
  if (raw.length === 8) {
    const year = Number(raw.slice(0, 4));
    const month = Number(raw.slice(4, 6)) - 1;
    const day = Number(raw.slice(6, 8));
    const dt = new Date(Date.UTC(year, month, day));
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      });
    }
  }
  return raw;
}

function mapBreakdown(
  res: Ga4RunReportResponse,
  totalBaseline: number,
  options?: { includeViewsMetricIndex?: number; cleanEmptyLabel?: string }
): AnalyticsBreakdownRow[] {
  const rows = res.rows ?? [];
  const computedTotal =
    totalBaseline > 0
      ? totalBaseline
      : rows.reduce((sum, r) => sum + toNum(r.metricValues?.[0]?.value), 0);

  return rows.map((row) => {
    const rawLabel = row.dimensionValues?.[0]?.value?.trim() ?? "";
    const label =
      !rawLabel || rawLabel === "(not set)"
        ? options?.cleanEmptyLabel ?? "Unknown"
        : rawLabel === "(direct)"
          ? "Direct / None"
          : rawLabel;

    const visitors = toNum(row.metricValues?.[0]?.value);
    const views =
      options?.includeViewsMetricIndex !== undefined
        ? toNum(row.metricValues?.[options.includeViewsMetricIndex]?.value)
        : undefined;

    const sharePct =
      computedTotal > 0 ? Math.round((visitors / computedTotal) * 100) : 0;

    return { label, visitors, views, sharePct };
  });
}

export function normalizeRange(raw: string | null): AnalyticsRange {
  if (raw === "24h" || raw === "7d" || raw === "30d" || raw === "90d") {
    return raw;
  }
  return "7d";
}

export async function fetchGa4AnalyticsDashboard(
  range: AnalyticsRange
): Promise<AnalyticsDashboardPayload | AnalyticsUnconfiguredPayload> {
  const config = await readGa4Config();
  if (config.missing.length > 0) {
    return {
      ok: true,
      configured: false,
      range,
      propertyId: config.propertyId,
      measurementId: config.measurementId,
      hasClientId: Boolean(config.clientId),
      hasClientSecret: Boolean(config.clientSecret),
      hasRefreshToken: Boolean(config.refreshToken),
      missing: config.missing,
    };
  }

  const accessToken = await getGoogleAccessToken(
    config.clientId,
    config.clientSecret,
    config.refreshToken
  );

  const { current, previous, timeDimension } = getDateRanges(range);
  const dateRanges = [current];

  const [
    realtimeRes,
    kpiCurrentRes,
    kpiPrevRes,
    seriesRes,
    pagesRes,
    landingPagesRes,
    referrersRes,
    channelsRes,
    campaignsRes,
    countriesRes,
    citiesRes,
    devicesRes,
    browsersRes,
    osRes,
    eventsRes,
  ] = await Promise.all([
    runGa4Endpoint(config.propertyId, accessToken, "runRealtimeReport", {
      dimensions: [{ name: "unifiedScreenName" }],
      metrics: [{ name: "activeUsers" }],
      limit: 8,
    }).catch((): Ga4RunReportResponse => ({ rows: [] })),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges: [current],
      metrics: [
        { name: "activeUsers" },
        { name: "screenPageViews" },
        { name: "sessions" },
        { name: "bounceRate" },
        { name: "averageSessionDuration" },
        { name: "newUsers" },
        { name: "engagementRate" },
      ],
    }),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges: [previous],
      metrics: [
        { name: "activeUsers" },
        { name: "screenPageViews" },
        { name: "sessions" },
        { name: "bounceRate" },
        { name: "averageSessionDuration" },
        { name: "newUsers" },
        { name: "engagementRate" },
      ],
    }),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: timeDimension }],
      metrics: [
        { name: "activeUsers" },
        { name: "screenPageViews" },
        { name: "sessions" },
      ],
      orderBys: [{ dimension: { dimensionName: timeDimension } }],
      limit: timeDimension === "dateHour" ? 48 : 95,
    }),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "pagePath" }],
      metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 20,
    }),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "landingPage" }],
      metrics: [{ name: "activeUsers" }, { name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 15,
    }).catch((): Ga4RunReportResponse => ({ rows: [] })),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "sessionSource" }],
      metrics: [{ name: "activeUsers" }, { name: "sessions" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 15,
    }),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "sessionDefaultChannelGroup" }],
      metrics: [{ name: "activeUsers" }, { name: "sessions" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 10,
    }).catch((): Ga4RunReportResponse => ({ rows: [] })),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "sessionCampaignName" }],
      metrics: [{ name: "activeUsers" }, { name: "sessions" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 12,
    }).catch((): Ga4RunReportResponse => ({ rows: [] })),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "country" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 15,
    }),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "city" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 15,
    }),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "deviceCategory" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 6,
    }),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "browser" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 10,
    }),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "operatingSystem" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 10,
    }),
    runGa4Endpoint(config.propertyId, accessToken, "runReport", {
      dateRanges,
      dimensions: [{ name: "eventName" }],
      metrics: [{ name: "eventCount" }, { name: "totalUsers" }],
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 15,
    }),
  ]);

  const curRow = kpiCurrentRes.rows?.[0]?.metricValues ?? [];
  const prevRow = kpiPrevRes.rows?.[0]?.metricValues ?? [];

  const visitorsNow = toNum(curRow[0]?.value);
  const pageViewsNow = toNum(curRow[1]?.value);
  const sessionsNow = toNum(curRow[2]?.value);
  const bounceNow = Math.round(toNum(curRow[3]?.value) * 100);
  const durationNow = Math.round(toNum(curRow[4]?.value));
  const newUsersNow = toNum(curRow[5]?.value);
  const engagementNow = Math.round(toNum(curRow[6]?.value) * 100);

  const visitorsPrev = toNum(prevRow[0]?.value);
  const pageViewsPrev = toNum(prevRow[1]?.value);
  const sessionsPrev = toNum(prevRow[2]?.value);
  const bouncePrev = Math.round(toNum(prevRow[3]?.value) * 100);
  const durationPrev = Math.round(toNum(prevRow[4]?.value));
  const newUsersPrev = toNum(prevRow[5]?.value);
  const engagementPrev = Math.round(toNum(prevRow[6]?.value) * 100);

  const isHourly = timeDimension === "dateHour";
  const rawSeries = (seriesRes.rows ?? []).map((row) => {
    const key = row.dimensionValues?.[0]?.value ?? "";
    return {
      key,
      label: formatSeriesLabel(key, isHourly),
      visitors: toNum(row.metricValues?.[0]?.value),
      pageViews: toNum(row.metricValues?.[1]?.value),
      sessions: toNum(row.metricValues?.[2]?.value),
    };
  });
  const series = isHourly ? rawSeries.slice(-24) : rawSeries;

  const realtimeRows = realtimeRes.rows ?? [];
  const realtimeTotal = realtimeRows.reduce(
    (sum, r) => sum + toNum(r.metricValues?.[0]?.value),
    0
  );
  const activePages = realtimeRows
    .map((r) => ({
      path: r.dimensionValues?.[0]?.value || "/",
      users: toNum(r.metricValues?.[0]?.value),
    }))
    .filter((p) => p.users > 0)
    .slice(0, 6);

  // If GA4 historical batch reports are still empty (first 12-24h of a new property)
  // but live realtime users are active, enrich the dashboard with real 30-min GA4 Realtime data.
  if (visitorsNow === 0 && pageViewsNow === 0 && realtimeTotal > 0) {
    const [
      rtSummaryRes,
      rtSeriesRes,
      rtCountriesRes,
      rtCitiesRes,
      rtDevicesRes,
      rtEventsRes,
    ] = await Promise.all([
      runGa4Endpoint(config.propertyId, accessToken, "runRealtimeReport", {
        metrics: [
          { name: "activeUsers" },
          { name: "screenPageViews" },
          { name: "eventCount" },
        ],
      }).catch((): Ga4RunReportResponse => ({ rows: [] })),
      runGa4Endpoint(config.propertyId, accessToken, "runRealtimeReport", {
        dimensions: [{ name: "minutesAgo" }],
        metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
        limit: 30,
      }).catch((): Ga4RunReportResponse => ({ rows: [] })),
      runGa4Endpoint(config.propertyId, accessToken, "runRealtimeReport", {
        dimensions: [{ name: "country" }],
        metrics: [{ name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
        limit: 12,
      }).catch((): Ga4RunReportResponse => ({ rows: [] })),
      runGa4Endpoint(config.propertyId, accessToken, "runRealtimeReport", {
        dimensions: [{ name: "city" }],
        metrics: [{ name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
        limit: 12,
      }).catch((): Ga4RunReportResponse => ({ rows: [] })),
      runGa4Endpoint(config.propertyId, accessToken, "runRealtimeReport", {
        dimensions: [{ name: "deviceCategory" }],
        metrics: [{ name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
        limit: 6,
      }).catch((): Ga4RunReportResponse => ({ rows: [] })),
      runGa4Endpoint(config.propertyId, accessToken, "runRealtimeReport", {
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }, { name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
        limit: 12,
      }).catch((): Ga4RunReportResponse => ({ rows: [] })),
    ]);

    const rtRow = rtSummaryRes.rows?.[0]?.metricValues ?? [];
    const rtUsers = toNum(rtRow[0]?.value) || realtimeTotal;
    const rtViews = toNum(rtRow[1]?.value);

    const byMinute = new Map<number, { visitors: number; pageViews: number }>();
    for (const row of rtSeriesRes.rows ?? []) {
      const m = Number.parseInt(row.dimensionValues?.[0]?.value ?? "", 10);
      if (Number.isFinite(m) && m >= 0 && m < 30) {
        byMinute.set(m, {
          visitors: toNum(row.metricValues?.[0]?.value),
          pageViews: toNum(row.metricValues?.[1]?.value),
        });
      }
    }

    const rtSeries: AnalyticsSeriesPoint[] = [];
    for (let m = 29; m >= 0; m--) {
      const entry = byMinute.get(m);
      rtSeries.push({
        key: String(m),
        label: m === 0 ? "Now" : `${m}m ago`,
        visitors: entry?.visitors ?? 0,
        pageViews: entry?.pageViews ?? 0,
        sessions: entry?.visitors ?? 0,
      });
    }

    return {
      ok: true,
      configured: true,
      range,
      dataMode: "realtime_fallback",
      generatedAt: new Date().toISOString(),
      propertyId: config.propertyId,
      measurementId: config.measurementId,
      realtime: {
        activeUsers: rtUsers,
        activePages,
      },
      kpis: {
        visitors: buildKpi(rtUsers, 0),
        pageViews: buildKpi(rtViews, 0),
        sessions: buildKpi(rtUsers, 0),
        bounceRate: buildKpi(0, 0),
        avgSessionDuration: buildKpi(0, 0),
        newUsers: buildKpi(rtUsers, 0),
        engagementRate: buildKpi(100, 0),
      },
      series: rtSeries,
      pages: mapBreakdown(realtimeRes, rtUsers, { cleanEmptyLabel: "/" }),
      landingPages: mapBreakdown(realtimeRes, rtUsers, { cleanEmptyLabel: "/" }),
      referrers: [],
      channels: [],
      campaigns: [],
      countries: mapBreakdown(rtCountriesRes, rtUsers),
      cities: mapBreakdown(rtCitiesRes, rtUsers),
      devices: mapBreakdown(rtDevicesRes, rtUsers),
      browsers: [],
      operatingSystems: [],
      events: mapBreakdown(rtEventsRes, 0, { includeViewsMetricIndex: 1 }),
    };
  }

  return {
    ok: true,
    configured: true,
    range,
    dataMode: "historical",
    generatedAt: new Date().toISOString(),
    propertyId: config.propertyId,
    measurementId: config.measurementId,
    realtime: {
      activeUsers: realtimeTotal,
      activePages,
    },
    kpis: {
      visitors: buildKpi(visitorsNow, visitorsPrev),
      pageViews: buildKpi(pageViewsNow, pageViewsPrev),
      sessions: buildKpi(sessionsNow, sessionsPrev),
      bounceRate: buildKpi(bounceNow, bouncePrev),
      avgSessionDuration: buildKpi(durationNow, durationPrev),
      newUsers: buildKpi(newUsersNow, newUsersPrev),
      engagementRate: buildKpi(engagementNow, engagementPrev),
    },
    series,
    pages: mapBreakdown(pagesRes, visitorsNow, {
      includeViewsMetricIndex: 1,
      cleanEmptyLabel: "/",
    }),
    landingPages: mapBreakdown(landingPagesRes, sessionsNow, {
      includeViewsMetricIndex: 1,
      cleanEmptyLabel: "/",
    }),
    referrers: mapBreakdown(referrersRes, visitorsNow, {
      includeViewsMetricIndex: 1,
      cleanEmptyLabel: "Direct / None",
    }),
    channels: mapBreakdown(channelsRes, visitorsNow, {
      includeViewsMetricIndex: 1,
      cleanEmptyLabel: "Unassigned",
    }),
    campaigns: mapBreakdown(campaignsRes, visitorsNow, {
      includeViewsMetricIndex: 1,
      cleanEmptyLabel: "(organic / none)",
    }),
    countries: mapBreakdown(countriesRes, visitorsNow),
    cities: mapBreakdown(citiesRes, visitorsNow),
    devices: mapBreakdown(devicesRes, visitorsNow),
    browsers: mapBreakdown(browsersRes, visitorsNow),
    operatingSystems: mapBreakdown(osRes, visitorsNow),
    events: mapBreakdown(eventsRes, 0, { includeViewsMetricIndex: 1 }),
  };
}
