import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminAccess } from "@/lib/auth/admin";
import { getPrisma } from "@/lib/db/prisma";
import {
  buildClaimOutreachEmail,
  processDueOutreachEmails,
  queueDailyOutreachBatch,
} from "@/lib/notifications/outreach";

export const dynamic = "force-dynamic";

const ActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("queue"),
    limit: z.number().int().min(1).max(30).optional(),
    citySlug: z.string().trim().max(80).optional(),
    windowHours: z.number().int().min(1).max(72).optional(),
  }),
  z.object({
    action: z.literal("process"),
    maxSend: z.number().int().min(1).max(10).optional(),
  }),
  z.object({
    action: z.literal("toggle_replied"),
    id: z.string().min(1),
    replied: z.boolean(),
  }),
  z.object({
    action: z.literal("skip"),
    id: z.string().min(1),
  }),
  z.object({
    action: z.literal("cancel_queued"),
  }),
]);

export async function GET(request: Request) {
  const denied = await verifyAdminAccess(request);
  if (denied) return denied;

  try {
    const url = new URL(request.url);
    const statusFilter = url.searchParams.get("status")?.trim() || undefined;
    const prisma = await getPrisma();

    const [
      emails,
      queuedCount,
      sentCount,
      failedCount,
      skippedCount,
      repliedCount,
      eligibleInstallers,
      cities,
    ] = await Promise.all([
      prisma.outreachEmail.findMany({
        where: statusFilter && statusFilter !== "all" ? { status: statusFilter } : {},
        orderBy: [{ scheduledFor: "desc" }],
        take: 250,
      }),
      prisma.outreachEmail.count({ where: { status: "queued" } }),
      prisma.outreachEmail.count({ where: { status: "sent" } }),
      prisma.outreachEmail.count({ where: { status: "failed" } }),
      prisma.outreachEmail.count({ where: { status: "skipped" } }),
      prisma.outreachEmail.count({ where: { replied: true } }),
      prisma.installer.count({
        where: {
          isDemoRecord: false,
          companyClaimed: false,
          emailDisplay: { not: null },
        },
      }),
      prisma.city.findMany({
        select: { slug: true, name: true },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({
      stats: {
        queued: queuedCount,
        sent: sentCount,
        failed: failedCount,
        skipped: skippedCount,
        replied: repliedCount,
        eligibleInstallers,
      },
      cities,
      emails: emails.map((row) => {
        const preview = buildClaimOutreachEmail({
          companyName: row.companyName,
          cityName: row.cityName,
          installerSlug: row.installerSlug,
        });
        return {
          ...row,
          previewText: preview.text,
        };
      }),
    });
  } catch (error) {
    console.error("[admin/outreach GET]", error);
    return NextResponse.json(
      { error: "Failed to load outreach log." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const denied = await verifyAdminAccess(request);
  if (denied) return denied;

  try {
    const body = await request.json();
    const parsed = ActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid outreach action payload." },
        { status: 400 }
      );
    }

    const prisma = await getPrisma();
    const data = parsed.data;

    if (data.action === "queue") {
      const result = await queueDailyOutreachBatch({
        limit: data.limit ?? 15,
        citySlug: data.citySlug || undefined,
        windowHours: data.windowHours ?? 24,
      });
      return NextResponse.json({ ok: true, result });
    }

    if (data.action === "process") {
      const result = await processDueOutreachEmails({
        maxSend: data.maxSend ?? 5,
      });
      return NextResponse.json({ ok: true, result });
    }

    if (data.action === "toggle_replied") {
      await prisma.outreachEmail.update({
        where: { id: data.id },
        data: { replied: data.replied },
      });
      return NextResponse.json({ ok: true });
    }

    if (data.action === "skip") {
      await prisma.outreachEmail.update({
        where: { id: data.id },
        data: {
          status: "skipped",
          errorMessage: "Manually skipped from admin console",
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (data.action === "cancel_queued") {
      const removed = await prisma.outreachEmail.deleteMany({
        where: { status: "queued" },
      });
      return NextResponse.json({ ok: true, deleted: removed.count });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("[admin/outreach POST]", error);
    return NextResponse.json(
      { error: "Outreach action failed." },
      { status: 500 }
    );
  }
}
