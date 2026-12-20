import { cache } from "react";
import { siteConfig } from "@/config/site";
import { EDITORIAL_GUIDES } from "@/lib/data/guides";
import { UK_CITIES } from "@/lib/data/locations";
import { CHARGER_BRANDS, SERVICE_CATEGORIES } from "@/lib/data/catalog";
import { getPrisma } from "@/lib/db/prisma";
import {
  mapCityRowToLocation,
  mapInstallerRowToRecord,
} from "@/lib/db/mappers";
import { extractPostcodeArea } from "@/lib/utils/postcode";
import type { Prisma } from "@/generated/prisma/client";
import type {
  ChargerBrandSlug,
  InstallerRecord,
  InstallerSearchParams,
  InstallerSearchResult,
} from "@/types/installer";
import type { CityLocation } from "@/types/location";
import type { GuideArticle } from "@/types/guide";

const CITY_DISPLAY_ORDER = new Map(
  UK_CITIES.map((city, idx) => [city.slug, idx])
);

const INSTALLER_INCLUDE = {
  certifications: true,
  reviews: true,
} as const;

const INSTALLER_LIST_INCLUDE = {
  certifications: true,
} as const;

/**
 * Prisma-backed repository layer.
 * Runs against local SQLite (`@prisma/adapter-better-sqlite3`) in local dev
 * and Cloudflare D1 (`@prisma/adapter-d1`) in Cloudflare Workers / D1 HTTP mode.
 */

export async function getAllInstallers(): Promise<InstallerRecord[]> {
  const prisma = await getPrisma();
  const rows = await prisma.installer.findMany({
    include: INSTALLER_INCLUDE,
    orderBy: [
      { certificationIndependentlyVerified: "desc" },
      { lastUpdatedAt: "desc" },
      { name: "asc" },
    ],
  });
  return rows.map(mapInstallerRowToRecord);
}

export async function getLiveInstallerSitemapEntries(): Promise<
  Array<{ slug: string; lastUpdatedAt: string }>
> {
  const prisma = await getPrisma();
  return prisma.installer.findMany({
    where: { isDemoRecord: false },
    select: { slug: true, lastUpdatedAt: true },
    orderBy: { lastUpdatedAt: "desc" },
  });
}

/**
 * Ultra-fast homepage query: uses SQL GROUP BY + single SQL brand aggregation
 * + top-4 query for the initial city only (London). Other cities load on-demand
 * via /api/installers/search so homepage HTML stays lean (~120 KB instead of 385 KB).
 */
export async function getHomeDirectoryOverview(): Promise<{
  cities: Array<{ city: CityLocation; installerCount: number }>;
  previewInstallers: InstallerRecord[];
  totalInstallersCount: number;
  brandCounts: Partial<Record<ChargerBrandSlug, number>>;
}> {
  const prisma = await getPrisma();
  const initialCitySlug = UK_CITIES[0]?.slug ?? "london";

  const [allCities, cityGroupRows, initialCityRows, brandSumRows] =
    await Promise.all([
      getAllCities(),
      prisma.installer.groupBy({
        by: ["citySlug"],
        where: siteConfig.isDemoMode ? {} : { isDemoRecord: false },
        _count: { _all: true },
      }),
      prisma.installer.findMany({
        where: {
          citySlug: initialCitySlug,
          ...(!siteConfig.isDemoMode ? { isDemoRecord: false } : {}),
        },
        include: INSTALLER_LIST_INCLUDE,
        orderBy: [
          { certificationIndependentlyVerified: "desc" },
          { companyClaimed: "desc" },
          { lastUpdatedAt: "desc" },
          { name: "asc" },
        ],
        take: 4,
      }),
      prisma.$queryRaw<
        Array<{
          ohme: number;
          hypervolt: number;
          zappi: number;
          podpoint: number;
          andersen: number;
          easee: number;
          zaptec: number;
          rolec: number;
        }>
      >`
        SELECT
          SUM(CASE WHEN chargerBrandsJson LIKE '%"ohme"%' THEN 1 ELSE 0 END) AS ohme,
          SUM(CASE WHEN chargerBrandsJson LIKE '%"hypervolt"%' THEN 1 ELSE 0 END) AS hypervolt,
          SUM(CASE WHEN chargerBrandsJson LIKE '%"myenergi-zappi"%' THEN 1 ELSE 0 END) AS zappi,
          SUM(CASE WHEN chargerBrandsJson LIKE '%"pod-point"%' THEN 1 ELSE 0 END) AS podpoint,
          SUM(CASE WHEN chargerBrandsJson LIKE '%"andersen"%' THEN 1 ELSE 0 END) AS andersen,
          SUM(CASE WHEN chargerBrandsJson LIKE '%"easee"%' THEN 1 ELSE 0 END) AS easee,
          SUM(CASE WHEN chargerBrandsJson LIKE '%"zaptec"%' THEN 1 ELSE 0 END) AS zaptec,
          SUM(CASE WHEN chargerBrandsJson LIKE '%"rolec"%' THEN 1 ELSE 0 END) AS rolec
        FROM Installer
        WHERE isDemoRecord = 0
      `,
    ]);

  const cityCounts = new Map<string, number>();
  let totalInstallersCount = 0;
  for (const g of cityGroupRows) {
    cityCounts.set(g.citySlug, g._count._all);
    totalInstallersCount += g._count._all;
  }

  // Strip verbose prose fields not rendered in homepage preview rows
  const previewInstallers = initialCityRows.map((row) => {
    const rec = mapInstallerRowToRecord(row);
    return {
      ...rec,
      description: "",
      registrationNote: "",
      serviceAreas: [],
      reviews: [],
    };
  });

  const b = brandSumRows[0];
  const brandCounts: Partial<Record<ChargerBrandSlug, number>> = {};
  if (b) {
    if (Number(b.ohme) > 0) brandCounts["ohme"] = Number(b.ohme);
    if (Number(b.hypervolt) > 0) brandCounts["hypervolt"] = Number(b.hypervolt);
    if (Number(b.zappi) > 0) brandCounts["myenergi-zappi"] = Number(b.zappi);
    if (Number(b.podpoint) > 0) brandCounts["pod-point"] = Number(b.podpoint);
    if (Number(b.andersen) > 0) brandCounts["andersen"] = Number(b.andersen);
    if (Number(b.easee) > 0) brandCounts["easee"] = Number(b.easee);
    if (Number(b.zaptec) > 0) brandCounts["zaptec"] = Number(b.zaptec);
    if (Number(b.rolec) > 0) brandCounts["rolec"] = Number(b.rolec);
  }

  return {
    cities: allCities.map((city) => ({
      city,
      installerCount: cityCounts.get(city.slug) ?? 0,
    })),
    previewInstallers,
    totalInstallersCount,
    brandCounts,
  };
}

export async function getSponsoredInstallers(): Promise<InstallerRecord[]> {
  const prisma = await getPrisma();
  const rows = await prisma.installer.findMany({
    where: { isSponsored: true },
    include: INSTALLER_INCLUDE,
    orderBy: { lastUpdatedAt: "desc" },
  });
  return rows.map(mapInstallerRowToRecord);
}

export const getInstallerBySlug = cache(
  async (slug: string): Promise<InstallerRecord | null> => {
    const prisma = await getPrisma();
    const row = await prisma.installer.findUnique({
      where: { slug },
      include: INSTALLER_INCLUDE,
    });
    return row ? mapInstallerRowToRecord(row) : null;
  }
);

export const getInstallersBySlugs = cache(
  async (slugs: string[]): Promise<InstallerRecord[]> => {
    const clean = Array.from(
      new Set(slugs.map((s) => s.trim().toLowerCase()).filter(Boolean))
    ).slice(0, 3);
    if (clean.length === 0) return [];

    const prisma = await getPrisma();
    const rows = await prisma.installer.findMany({
      where: {
        slug: { in: clean },
        ...(!siteConfig.isDemoMode ? { isDemoRecord: false } : {}),
      },
      include: INSTALLER_LIST_INCLUDE,
    });

    const bySlug = new Map(
      rows.map((row) => [row.slug, mapInstallerRowToRecord(row)])
    );
    return clean
      .map((slug) => bySlug.get(slug))
      .filter((item): item is InstallerRecord => Boolean(item));
  }
);

export async function getRelatedInstallers(
  installer: InstallerRecord,
  limit = 3
): Promise<InstallerRecord[]> {
  const prisma = await getPrisma();
  const liveFilter = !siteConfig.isDemoMode ? { isDemoRecord: false } : {};

  // Use a deterministic slug ring within the same city so every installer
  // receives balanced internal links instead of always linking to the first 3 rows.
  const sameCityAfter = await prisma.installer.findMany({
    where: {
      id: { not: installer.id },
      citySlug: installer.citySlug,
      slug: { gt: installer.slug },
      ...liveFilter,
    },
    include: INSTALLER_LIST_INCLUDE,
    orderBy: { slug: "asc" },
    take: limit,
  });

  const picked = [...sameCityAfter];

  if (picked.length < limit) {
    const sameCityBefore = await prisma.installer.findMany({
      where: {
        id: { notIn: [installer.id, ...picked.map((row) => row.id)] },
        citySlug: installer.citySlug,
        slug: { lte: installer.slug },
        ...liveFilter,
      },
      include: INSTALLER_LIST_INCLUDE,
      orderBy: { slug: "asc" },
      take: limit - picked.length,
    });
    picked.push(...sameCityBefore);
  }

  if (picked.length < limit) {
    const sameRegionAfter = await prisma.installer.findMany({
      where: {
        id: { notIn: [installer.id, ...picked.map((row) => row.id)] },
        citySlug: { not: installer.citySlug },
        region: installer.region,
        slug: { gt: installer.slug },
        ...liveFilter,
      },
      include: INSTALLER_LIST_INCLUDE,
      orderBy: { slug: "asc" },
      take: limit - picked.length,
    });
    picked.push(...sameRegionAfter);
  }

  if (picked.length < limit) {
    const sameRegionBefore = await prisma.installer.findMany({
      where: {
        id: { notIn: [installer.id, ...picked.map((row) => row.id)] },
        citySlug: { not: installer.citySlug },
        region: installer.region,
        slug: { lte: installer.slug },
        ...liveFilter,
      },
      include: INSTALLER_LIST_INCLUDE,
      orderBy: { slug: "asc" },
      take: limit - picked.length,
    });
    picked.push(...sameRegionBefore);
  }

  return picked.slice(0, limit).map(mapInstallerRowToRecord);
}

interface KvCacheBinding {
  get(key: string, type: "json"): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

const MEMORY_SEARCH_CACHE = new Map<
  string,
  { expiresAt: number; value: InstallerSearchResult }
>();

async function getEdgeKvCache(): Promise<KvCacheBinding | null> {
  try {
    const mod = (await import(
      /* webpackIgnore: true */ "cloudflare:workers"
    )) as { env?: { VINEXT_KV_CACHE?: KvCacheBinding } };
    return mod?.env?.VINEXT_KV_CACHE ?? null;
  } catch {
    return null;
  }
}

/**
 * SQL-first paginated installer search — pushes all filters, sorting, and pagination
 * directly into SQLite / Cloudflare D1, backed by L1 isolate RAM (60s) + L2 global
 * Cloudflare KV edge cache (300s) for non-free-text directory views.
 */
export async function searchInstallers(
  params: InstallerSearchParams = {}
): Promise<InstallerSearchResult> {
  const {
    query = "",
    city = "",
    service = "",
    brand = "",
    segment = "",
    verifiedOnly = false,
    sort = "relevance",
    page = 1,
    pageSize = 9,
  } = params;

  const trimmedQuery = query.trim();
  const safePageSize = Math.max(1, Math.min(pageSize, 24));
  const safeRequestedPage = Math.max(1, page);

  // L1 RAM + L2 Edge KV cache for directory browse & filter views (no free-text query)
  const kvKey = !trimmedQuery
    ? `dir:search:v2:${siteConfig.isDemoMode ? "d" : "p"}:${city.toLowerCase()}:${service}:${brand}:${segment}:${verifiedOnly ? 1 : 0}:${sort}:${safeRequestedPage}:${safePageSize}`
    : null;

  if (kvKey) {
    const mem = MEMORY_SEARCH_CACHE.get(kvKey);
    if (mem && mem.expiresAt > Date.now()) {
      return mem.value;
    }
  }

  const kv = kvKey ? await getEdgeKvCache() : null;
  if (kv && kvKey) {
    try {
      const cached = (await kv.get(kvKey, "json")) as InstallerSearchResult | null;
      if (cached && Array.isArray(cached.items)) {
        if (MEMORY_SEARCH_CACHE.size > 60) MEMORY_SEARCH_CACHE.clear();
        MEMORY_SEARCH_CACHE.set(kvKey, {
          expiresAt: Date.now() + 60_000,
          value: cached,
        });
        return cached;
      }
    } catch {
      // fall through to D1
    }
  }

  const prisma = await getPrisma();
  const andConditions: Prisma.InstallerWhereInput[] = [];

  if (!siteConfig.isDemoMode) {
    andConditions.push({ isDemoRecord: false });
  }
  if (city) {
    andConditions.push({ citySlug: city.toLowerCase() });
  }
  if (verifiedOnly) {
    andConditions.push({ certificationIndependentlyVerified: true });
  }
  if (service) {
    andConditions.push({ servicesJson: { contains: `"${service}"` } });
  }
  if (brand) {
    andConditions.push({ chargerBrandsJson: { contains: `"${brand}"` } });
  }
  if (segment) {
    andConditions.push({ segmentsJson: { contains: `"${segment}"` } });
  }

  const postcodeArea = extractPostcodeArea(trimmedQuery);
  if (trimmedQuery) {
    const orClauses: Prisma.InstallerWhereInput[] = [
      { name: { contains: trimmedQuery } },
      { cityName: { contains: trimmedQuery } },
      { region: { contains: trimmedQuery } },
      { shortDescription: { contains: trimmedQuery } },
      { postcodeAreasJson: { contains: trimmedQuery.toUpperCase() } },
      { serviceAreasJson: { contains: trimmedQuery } },
      { chargerBrandsJson: { contains: trimmedQuery.toLowerCase() } },
    ];
    if (postcodeArea) {
      orClauses.push({
        postcodeAreasJson: { contains: `"${postcodeArea.toUpperCase()}"` },
      });
    }
    andConditions.push({ OR: orClauses });
  }

  const where: Prisma.InstallerWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const orderBy: Prisma.InstallerOrderByWithRelationInput[] =
    sort === "name_asc"
      ? [{ name: "asc" }]
      : sort === "recently_updated"
        ? [{ lastUpdatedAt: "desc" }, { name: "asc" }]
        : [
            { certificationIndependentlyVerified: "desc" },
            { companyRegistrationChecked: "desc" },
            { companyClaimed: "desc" },
            { contactDetailsConfirmed: "desc" },
            { lastUpdatedAt: "desc" },
            { name: "asc" },
          ];

  const initialSkip = (safeRequestedPage - 1) * safePageSize;

  // Run count and page rows in parallel for a single D1 round-trip on normal pages
  const [total, initialRows] = await Promise.all([
    prisma.installer.count({ where }),
    prisma.installer.findMany({
      where,
      include: INSTALLER_LIST_INCLUDE,
      orderBy,
      skip: initialSkip,
      take: safePageSize,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const safePage = Math.max(1, Math.min(safeRequestedPage, totalPages));
  const rows =
    safePage !== safeRequestedPage && total > 0
      ? await prisma.installer.findMany({
          where,
          include: INSTALLER_LIST_INCLUDE,
          orderBy,
          skip: (safePage - 1) * safePageSize,
          take: safePageSize,
        })
      : initialRows;

  const result: InstallerSearchResult = {
    items: rows.map((row) => {
      const rec = mapInstallerRowToRecord(row);
      return {
        ...rec,
        description: "",
        registrationNote: "",
        serviceAreas: [],
        reviews: [],
      };
    }),
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
  };

  if (kvKey) {
    if (MEMORY_SEARCH_CACHE.size > 60) MEMORY_SEARCH_CACHE.clear();
    MEMORY_SEARCH_CACHE.set(kvKey, {
      expiresAt: Date.now() + 60_000,
      value: result,
    });
  }

  if (kv && kvKey) {
    try {
      await kv.put(kvKey, JSON.stringify(result), { expirationTtl: 300 });
    } catch {
      // ignore KV write errors
    }
  }

  return result;
}

export const getAllCities = cache(async (): Promise<CityLocation[]> => {
  const prisma = await getPrisma();
  const rows = await prisma.city.findMany();
  return rows
    .map(mapCityRowToLocation)
    .sort((a, b) => {
      const orderA = CITY_DISPLAY_ORDER.get(a.slug) ?? 999;
      const orderB = CITY_DISPLAY_ORDER.get(b.slug) ?? 999;
      if (orderA !== orderB) return orderA - orderB;
      return a.name.localeCompare(b.name);
    });
});

export const getCityBySlug = cache(
  async (slug: string): Promise<CityLocation | null> => {
    const prisma = await getPrisma();
    const row = await prisma.city.findUnique({
      where: { slug: slug.toLowerCase() },
    });
    return row ? mapCityRowToLocation(row) : null;
  }
);

export async function getInstallersForCity(
  citySlug: string
): Promise<InstallerRecord[]> {
  const prisma = await getPrisma();
  const rows = await prisma.installer.findMany({
    where: {
      citySlug: citySlug.toLowerCase(),
      ...(!siteConfig.isDemoMode ? { isDemoRecord: false } : {}),
    },
    include: INSTALLER_INCLUDE,
    orderBy: [
      { certificationIndependentlyVerified: "desc" },
      { companyClaimed: "desc" },
      { lastUpdatedAt: "desc" },
      { name: "asc" },
    ],
  });
  return rows.map(mapInstallerRowToRecord);
}

export async function isCityIndexable(city: CityLocation): Promise<boolean> {
  const prisma = await getPrisma();
  const count = await prisma.installer.count({
    where: {
      citySlug: city.slug,
      isDemoRecord: false,
    },
  });
  return count >= city.minInstallersForIndex;
}

export async function getCitiesWithInstallerCounts(): Promise<
  Array<{ city: CityLocation; installerCount: number }>
> {
  const prisma = await getPrisma();
  const rows = await prisma.city.findMany({
    include: {
      _count: {
        select: {
          installers: siteConfig.isDemoMode
            ? true
            : { where: { isDemoRecord: false } },
        },
      },
    },
  });

  return rows
    .map((row) => ({
      city: mapCityRowToLocation(row),
      installerCount: row._count.installers,
    }))
    .sort((a, b) => {
      const orderA = CITY_DISPLAY_ORDER.get(a.city.slug) ?? 999;
      const orderB = CITY_DISPLAY_ORDER.get(b.city.slug) ?? 999;
      if (orderA !== orderB) return orderA - orderB;
      return a.city.name.localeCompare(b.city.name);
    });
}

export async function getIndexableCities(): Promise<
  Array<{ city: CityLocation; installerCount: number }>
> {
  const prisma = await getPrisma();
  const rows = await prisma.city.findMany({
    include: {
      _count: {
        select: {
          installers: { where: { isDemoRecord: false } },
        },
      },
    },
  });

  return rows
    .map((row) => ({
      city: mapCityRowToLocation(row),
      installerCount: row._count.installers,
    }))
    .filter((entry) => entry.installerCount >= entry.city.minInstallersForIndex)
    .sort((a, b) => {
      const orderA = CITY_DISPLAY_ORDER.get(a.city.slug) ?? 999;
      const orderB = CITY_DISPLAY_ORDER.get(b.city.slug) ?? 999;
      if (orderA !== orderB) return orderA - orderB;
      return a.city.name.localeCompare(b.city.name);
    });
}

export async function getAllGuides(): Promise<GuideArticle[]> {
  return EDITORIAL_GUIDES;
}

export async function getGuideBySlug(
  slug: string
): Promise<GuideArticle | null> {
  return EDITORIAL_GUIDES.find((g) => g.slug === slug) ?? null;
}

export interface QuoteMatchInput {
  postcode: string;
  installationType: string;
  preferredBrand?: string;
  preferredInstallerSlug?: string;
}

export interface ScoredInstallerMatch {
  installer: InstallerRecord;
  score: number;
}

export async function scoreInstallersForQuote(
  input: QuoteMatchInput
): Promise<ScoredInstallerMatch[]> {
  const prisma = await getPrisma();
  const area = extractPostcodeArea(input.postcode);

  // Narrow candidates in SQL instead of loading all 5,000+ installers
  const orConditions: Prisma.InstallerWhereInput[] = [];
  if (input.preferredInstallerSlug) {
    orConditions.push({ slug: input.preferredInstallerSlug });
  }
  if (area) {
    orConditions.push({
      postcodeAreasJson: { contains: `"${area.toUpperCase()}"` },
    });
  }

  const candidateRows = await prisma.installer.findMany({
    where: {
      ...(!siteConfig.isDemoMode ? { isDemoRecord: false } : {}),
      ...(orConditions.length > 0 ? { OR: orConditions } : {}),
    },
    include: INSTALLER_LIST_INCLUDE,
    orderBy: [
      { certificationIndependentlyVerified: "desc" },
      { companyClaimed: "desc" },
      { contactDetailsConfirmed: "desc" },
    ],
    take: 60,
  });

  const candidates = candidateRows.map(mapInstallerRowToRecord);
  const isCommercial =
    input.installationType === "workplace-commercial" ||
    input.installationType === "fleet-depot";

  const scored = candidates.map((installer) => {
    let score = 0;
    if (
      input.preferredInstallerSlug &&
      installer.slug === input.preferredInstallerSlug
    ) {
      score += 100;
    }
    if (
      area &&
      installer.postcodeAreas.some(
        (p) => p.toUpperCase() === area.toUpperCase()
      )
    ) {
      score += 20;
    }
    if (isCommercial && installer.segments.includes("commercial")) {
      score += 10;
    }
    if (!isCommercial && installer.segments.includes("residential")) {
      score += 10;
    }
    if (
      input.preferredBrand &&
      input.preferredBrand !== "no-preference" &&
      installer.chargerBrands.includes(input.preferredBrand as ChargerBrandSlug)
    ) {
      score += 8;
    }
    if (installer.verification.certificationIndependentlyVerified) {
      score += 5;
    }
    return { installer, score };
  });

  return scored
    .filter((entry) => entry.score >= 15)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

export async function matchInstallersForQuote(
  input: QuoteMatchInput
): Promise<InstallerRecord[]> {
  const scored = await scoreInstallersForQuote(input);
  return scored.map((entry) => entry.installer);
}

export function getSearchSuggestionsData(cities: CityLocation[] = UK_CITIES) {
  return {
    cities: cities.map((c) => ({
      slug: c.slug,
      name: c.name,
      region: c.region,
      dnoName: c.dnoName,
      postcodeAreas: c.postcodeAreas,
      postcodeSample: c.postcodeAreas.slice(0, 3).join(", "),
    })),
    services: SERVICE_CATEGORIES.map((s) => ({
      slug: s.slug,
      name: s.shortName,
    })),
    brands: CHARGER_BRANDS.map((b) => ({
      slug: b.slug,
      name: b.name,
    })),
  };
}
