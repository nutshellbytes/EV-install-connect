import { NextResponse } from "next/server";
import { verifyAdminAccess } from "@/lib/auth/admin";
import { getActiveDatabaseMode, getPrisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await verifyAdminAccess(request);
  if (denied) return denied;

  try {
    const [prisma, databaseMode] = await Promise.all([
      getPrisma(),
      getActiveDatabaseMode(),
    ]);

    const [
      rawInstallers,
      quoteMatchGroups,
      claimGroups,
      cities,
      quotes,
      pendingRegRows,
      recentReviewedRegRows,
      claims,
      contactMessages,
      totalQuotes,
      pendingRegistrations,
      pendingClaims,
      newContactMessages,
    ] = await Promise.all([
      prisma.installer.findMany({
        select: {
          id: true,
          slug: true,
          name: true,
          citySlug: true,
          cityName: true,
          region: true,
          shortDescription: true,
          postcodeAreasJson: true,
          segmentsJson: true,
          servicesJson: true,
          chargerBrandsJson: true,
          websiteUrl: true,
          phoneDisplay: true,
          emailDisplay: true,
          isDemoRecord: true,
          companyClaimed: true,
          companyRegistrationChecked: true,
          certificationIndependentlyVerified: true,
          contactDetailsConfirmed: true,
          isSponsored: true,
          lastVerifiedAt: true,
          lastUpdatedAt: true,
          certifications: {
            select: {
              id: true,
              code: true,
              verificationState: true,
            },
          },
        },
        orderBy: [{ isDemoRecord: "asc" }, { updatedAt: "desc" }, { name: "asc" }],
      }),
      prisma.quoteMatch.groupBy({
        by: ["installerId"],
        _count: { _all: true },
      }),
      prisma.businessClaim.groupBy({
        by: ["installerId"],
        where: { installerId: { not: null } },
        _count: { _all: true },
      }),
      prisma.city.findMany({
        select: { slug: true, name: true, region: true },
        orderBy: { name: "asc" },
      }),
      prisma.quoteRequest.findMany({
        include: {
          matches: {
            include: {
              installer: {
                select: { id: true, slug: true, name: true, cityName: true },
              },
            },
            orderBy: { matchScore: "desc" },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      // Load all pending registrations (for review & bulk publish) + 200 most recent reviewed
      prisma.businessRegistration.findMany({
        where: { status: "pending" },
        orderBy: { createdAt: "desc" },
        take: 5000,
      }),
      prisma.businessRegistration.findMany({
        where: { status: { not: "pending" } },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.businessClaim.findMany({
        include: {
          installer: {
            select: {
              id: true,
              slug: true,
              name: true,
              cityName: true,
              companyClaimed: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.contactMessage.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.quoteRequest.count(),
      prisma.businessRegistration.count({ where: { status: "pending" } }),
      prisma.businessClaim.count({ where: { status: "pending" } }),
      prisma.contactMessage.count({ where: { status: "new" } }),
    ]);

    const quoteCountByInstaller = new Map<string, number>();
    for (const row of quoteMatchGroups) {
      quoteCountByInstaller.set(row.installerId, row._count._all);
    }

    const claimCountByInstaller = new Map<string, number>();
    for (const row of claimGroups) {
      if (row.installerId) {
        claimCountByInstaller.set(row.installerId, row._count._all);
      }
    }

    const installers = rawInstallers.map((inst) => ({
      ...inst,
      description: "",
      serviceAreasJson: "[]",
      openingHoursSummary: null,
      registrationNote: "",
      _count: {
        quoteMatches: quoteCountByInstaller.get(inst.id) ?? 0,
        claims: claimCountByInstaller.get(inst.id) ?? 0,
      },
    }));

    const registrations = [...pendingRegRows, ...recentReviewedRegRows];

    const verifiedInstallers = installers.filter(
      (item) => item.certificationIndependentlyVerified
    ).length;
    const demoInstallers = installers.filter((item) => item.isDemoRecord).length;

    return NextResponse.json({
      ok: true,
      databaseMode,
      counts: {
        installers: installers.length,
        liveInstallers: installers.length - demoInstallers,
        demoInstallers,
        verifiedInstallers,
        cities: cities.length,
        quotes: totalQuotes,
        pendingRegistrations,
        pendingClaims,
        newContactMessages,
      },
      cities,
      quotes,
      registrations,
      claims,
      contactMessages,
      installers,
    });
  } catch (error) {
    console.error("[GET /api/admin/overview]", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load admin overview." },
      { status: 500 }
    );
  }
}
