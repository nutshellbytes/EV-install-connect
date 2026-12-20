import { siteConfig } from "@/config/site";
import { getPrisma } from "@/lib/db/prisma";
import { sendTransactionalEmail } from "@/lib/notifications/mailer";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeEmail(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(cleaned)) return null;
  return cleaned;
}

export function generateStaggeredSchedule(
  count: number,
  startAt = new Date(),
  windowHours = 24
): Date[] {
  if (count <= 0) return [];
  const totalMs = Math.max(1, windowHours) * 60 * 60 * 1000;
  const slotMs = totalMs / count;
  const startMs = startAt.getTime();
  const times: Date[] = [];

  for (let i = 0; i < count; i++) {
    // Spread across the window with random jitter inside each slot so
    // emails never fire together or on a robotic fixed interval.
    const jitter = 0.15 + Math.random() * 0.7;
    const offset = Math.floor(i * slotMs + slotMs * jitter);
    times.push(new Date(startMs + offset));
  }

  return times;
}

export function buildClaimOutreachEmail(params: {
  companyName: string;
  cityName: string;
  installerSlug: string;
}) {
  const { companyName, cityName, installerSlug } = params;
  const listingUrl = `${siteConfig.domain}/installers/${installerSlug}`;
  const claimUrl = `${siteConfig.domain}/for-installers?claim=${encodeURIComponent(
    installerSlug
  )}`;

  const subject = `Quick check on your EVInstallConnect listing (${companyName})`;

  const text = [
    `Hi ${companyName} team,`,
    "",
    `I run EVInstallConnect (evinstallconnect.com), an independent UK directory for homeowners comparing local EV charger installers.`,
    "",
    `We have a listing up for ${companyName} covering ${cityName}:`,
    listingUrl,
    "",
    `I wanted to make sure your phone number, services, and accreditation details (NICEIC, NAPIT, ECA, SELECT, or OZEV) are accurate. You can claim and update the listing for free here:`,
    claimUrl,
    "",
    `If you would rather have anything changed or removed, just reply to this email and let me know.`,
    "",
    `Best,`,
    `EVInstallConnect Team`,
    siteConfig.contactEmail,
  ].join("\n");

  const html = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1f2933; line-height: 1.6; max-width: 600px;">
  <p>Hi ${escapeHtml(companyName)} team,</p>
  <p>I run <strong>EVInstallConnect</strong> (<a href="${escapeHtml(siteConfig.domain)}" style="color: #072E2D;">evinstallconnect.com</a>), an independent UK directory for homeowners comparing local EV charger installers.</p>
  <p>We have a listing up for <strong>${escapeHtml(companyName)}</strong> covering ${escapeHtml(cityName)}:<br/>
    <a href="${escapeHtml(listingUrl)}" style="color: #0B6B68;">${escapeHtml(listingUrl)}</a>
  </p>
  <p>I wanted to make sure your phone number, services, and accreditation details (NICEIC, NAPIT, ECA, SELECT, or OZEV) are accurate. You can claim and update the listing for free here:</p>
  <p><a href="${escapeHtml(claimUrl)}" style="display: inline-block; background: #072E2D; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600;">Claim your free listing</a></p>
  <p style="font-size: 13px; color: #52606d;">If you would rather have anything changed or removed, just reply to this email and let me know.</p>
  <p>Best,<br/>EVInstallConnect Team<br/><span style="color: #52606d;">${escapeHtml(siteConfig.contactEmail)}</span></p>
</div>
  `.trim();

  return { subject, text, html };
}

export async function queueDailyOutreachBatch(options: {
  limit?: number;
  citySlug?: string;
  windowHours?: number;
}): Promise<{
  queued: number;
  skippedNoEmail: number;
  windowHours: number;
  firstScheduledFor: string | null;
  lastScheduledFor: string | null;
}> {
  const limit = Math.min(Math.max(1, options.limit ?? 15), 30);
  const windowHours = Math.min(Math.max(1, options.windowHours ?? 24), 72);
  const citySlug = options.citySlug?.trim() || undefined;

  const prisma = await getPrisma();

  const existing = await prisma.outreachEmail.findMany({
    select: { installerId: true, toEmail: true },
  });
  const contactedInstallerIds = new Set(existing.map((row) => row.installerId));
  const contactedEmails = new Set(
    existing.map((row) => row.toEmail.trim().toLowerCase())
  );

  const candidates = await prisma.installer.findMany({
    where: {
      isDemoRecord: false,
      companyClaimed: false,
      emailDisplay: { not: null },
      ...(citySlug ? { citySlug } : {}),
    },
    select: {
      id: true,
      slug: true,
      name: true,
      citySlug: true,
      cityName: true,
      emailDisplay: true,
    },
    orderBy: [{ certificationIndependentlyVerified: "desc" }, { slug: "asc" }],
    take: Math.max(limit * 8, 120),
  });

  const selected: Array<{
    id: string;
    slug: string;
    name: string;
    citySlug: string;
    cityName: string;
    email: string;
  }> = [];
  let skippedNoEmail = 0;

  for (const row of candidates) {
    if (selected.length >= limit) break;
    if (contactedInstallerIds.has(row.id)) continue;
    const email = normalizeEmail(row.emailDisplay);
    if (!email) {
      skippedNoEmail += 1;
      continue;
    }
    if (contactedEmails.has(email)) continue;

    contactedInstallerIds.add(row.id);
    contactedEmails.add(email);
    selected.push({
      id: row.id,
      slug: row.slug,
      name: row.name,
      citySlug: row.citySlug,
      cityName: row.cityName,
      email,
    });
  }

  if (selected.length === 0) {
    return {
      queued: 0,
      skippedNoEmail,
      windowHours,
      firstScheduledFor: null,
      lastScheduledFor: null,
    };
  }

  const times = generateStaggeredSchedule(
    selected.length,
    new Date(),
    windowHours
  );

  await prisma.outreachEmail.createMany({
    data: selected.map((item, idx) => {
      const { subject } = buildClaimOutreachEmail({
        companyName: item.name,
        cityName: item.cityName,
        installerSlug: item.slug,
      });
      return {
        installerId: item.id,
        installerSlug: item.slug,
        companyName: item.name,
        citySlug: item.citySlug,
        cityName: item.cityName,
        toEmail: item.email,
        subject,
        templateType: "claim",
        status: "queued",
        scheduledFor: times[idx] ?? new Date(),
      };
    }),
  });

  return {
    queued: selected.length,
    skippedNoEmail,
    windowHours,
    firstScheduledFor: times[0]?.toISOString() ?? null,
    lastScheduledFor: times[times.length - 1]?.toISOString() ?? null,
  };
}

export async function processDueOutreachEmails(options?: {
  maxSend?: number;
}): Promise<{
  checked: number;
  sent: number;
  failed: number;
  skipped: number;
}> {
  const maxSend = Math.min(Math.max(1, options?.maxSend ?? 3), 10);
  const prisma = await getPrisma();
  const now = new Date();

  const due = await prisma.outreachEmail.findMany({
    where: {
      status: "queued",
      scheduledFor: { lte: now },
    },
    include: {
      installer: {
        select: {
          companyClaimed: true,
        },
      },
    },
    orderBy: { scheduledFor: "asc" },
    take: maxSend,
  });

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const item of due) {
    if (item.installer.companyClaimed) {
      await prisma.outreachEmail.update({
        where: { id: item.id },
        data: {
          status: "skipped",
          errorMessage: "Installer already claimed listing",
        },
      });
      skipped += 1;
      continue;
    }

    const emailContent = buildClaimOutreachEmail({
      companyName: item.companyName,
      cityName: item.cityName,
      installerSlug: item.installerSlug,
    });

    const result = await sendTransactionalEmail({
      to: item.toEmail,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html,
      replyTo: siteConfig.contactEmail,
    });

    if (result.delivered) {
      await prisma.outreachEmail.update({
        where: { id: item.id },
        data: {
          status: "sent",
          sentAt: new Date(),
          errorMessage: null,
        },
      });
      sent += 1;
    } else {
      await prisma.outreachEmail.update({
        where: { id: item.id },
        data: {
          status: "failed",
          errorMessage: result.error ?? "Email dispatch failed",
        },
      });
      failed += 1;
    }
  }

  return {
    checked: due.length,
    sent,
    failed,
    skipped,
  };
}
