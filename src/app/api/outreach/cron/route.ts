import { NextResponse } from "next/server";
import { verifyAdminKeyCandidate } from "@/lib/auth/admin";
import { processDueOutreachEmails } from "@/lib/notifications/outreach";

export const dynamic = "force-dynamic";

function extractBearerToken(request: Request): string {
  const auth = request.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return request.headers.get("x-cron-secret")?.trim() ?? "";
}

async function authorizeCron(request: Request): Promise<boolean> {
  const candidate = extractBearerToken(request);
  if (!candidate) return false;
  const cronSecret = process.env.OUTREACH_CRON_SECRET?.trim();
  if (cronSecret && candidate === cronSecret) return true;
  return verifyAdminKeyCandidate(candidate);
}

/**
 * Trigger periodically (for example every 15 to 30 minutes) to send any
 * queued outreach emails whose random staggered scheduledFor time has arrived.
 */
export async function POST(request: Request) {
  const ok = await authorizeCron(request);
  if (!ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await processDueOutreachEmails({ maxSend: 3 });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[outreach/cron]", error);
    return NextResponse.json(
      { error: "Failed to process due outreach emails." },
      { status: 500 }
    );
  }
}
