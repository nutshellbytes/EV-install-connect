import { siteConfig } from "@/config/site";
import type { InstallerRecord } from "@/types/installer";

export interface EmailMessage {
  to: string | string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

export interface DispatchSummary {
  channel: "cloudflare-email" | "webhook" | "log-only";
  delivered: boolean;
}

interface CloudflareEmailAddress {
  email: string;
  name: string;
}

interface CloudflareSendEmailBinding {
  send(message: {
    to: string | string[];
    from: string | CloudflareEmailAddress;
    subject: string;
    text: string;
    html: string;
    replyTo?: string;
  }): Promise<{ messageId?: string } | void>;
}

function isCloudflareWorkersRuntime(): boolean {
  return (
    typeof navigator !== "undefined" &&
    navigator.userAgent === "Cloudflare-Workers"
  );
}

async function resolveSendEmailBinding(): Promise<CloudflareSendEmailBinding | null> {
  if (!isCloudflareWorkersRuntime()) {
    return null;
  }

  try {
    const cfWorkers = (await import(
      /* webpackIgnore: true */ "cloudflare:workers"
    )) as { env?: { EMAIL?: CloudflareSendEmailBinding } };
    return cfWorkers?.env?.EMAIL ?? null;
  } catch {
    return null;
  }
}

function parseEmailFrom(): string | CloudflareEmailAddress {
  const raw =
    process.env.EMAIL_FROM?.trim() ||
    `${siteConfig.name} <noreply@evinstallconnect.com>`;
  const match = raw.match(/^\s*(.+?)\s*<([^<>]+)>\s*$/);
  if (match?.[1] && match[2]) {
    const name = match[1].trim().replace(/^["']|["']$/g, "");
    const email = match[2].trim();
    if (name && email) {
      return { email, name };
    }
    if (email) {
      return email;
    }
  }
  return raw;
}

function getAdminNotificationEmail(): string {
  return (
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() || siteConfig.contactEmail
  );
}

async function sendViaCloudflareEmail(
  binding: CloudflareSendEmailBinding,
  message: EmailMessage
): Promise<boolean> {
  try {
    const result = await binding.send({
      from: parseEmailFrom(),
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      ...(message.replyTo ? { replyTo: message.replyTo } : {}),
    });
    console.info(
      JSON.stringify({
        event: "cloudflare_email_sent",
        messageId:
          result && typeof result === "object" && "messageId" in result
            ? result.messageId ?? null
            : null,
        subject: message.subject,
      })
    );
    return true;
  } catch (error) {
    const err = error as Error & { code?: string };
    console.error(
      JSON.stringify({
        event: "cloudflare_email_error",
        code: err?.code ?? null,
        message: err instanceof Error ? err.message : String(error),
        subject: message.subject,
      })
    );
    return false;
  }
}

async function signWebhookPayload(
  payload: string,
  secret: string
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sendViaWebhook(
  event: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const webhookUrl = process.env.NOTIFICATION_WEBHOOK_URL?.trim();
  if (!webhookUrl) return false;

  const body = JSON.stringify({
    event,
    timestamp: new Date().toISOString(),
    source: siteConfig.domain,
    payload,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "EVInstallConnect-Notifier/1.0",
  };

  const webhookSecret = process.env.NOTIFICATION_WEBHOOK_SECRET?.trim();
  if (webhookSecret) {
    headers["X-EVIC-Signature-256"] = `sha256=${await signWebhookPayload(
      body,
      webhookSecret
    )}`;
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(8_000),
      body,
    });
    if (!response.ok) {
      console.error(
        JSON.stringify({
          event: "webhook_dispatch_failed",
          status: response.status,
          notificationEvent: event,
        })
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "webhook_dispatch_error",
        notificationEvent: event,
        message: error instanceof Error ? error.message : String(error),
      })
    );
    return false;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatLabelValue(raw: string): string {
  return raw
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Bulletproof table-based Key-Value metadata grid (renders cleanly in Gmail, Apple Mail, Outlook).
 */
function renderDetailGrid(
  rows: Array<{ label: string; value: string; mono?: boolean; href?: string }>
): string {
  const filtered = rows.filter((r) => r.value.trim().length > 0);
  if (filtered.length === 0) return "";

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;background-color:#FAFDFC;border:1px solid #DCEAE6;border-radius:12px;border-collapse:separate;">
    ${filtered
      .map((row, idx) => {
        const borderTop = idx === 0 ? "" : "border-top:1px solid #E6F1EE;";
        const valueFont = row.mono
          ? "font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;"
          : "";
        const renderedVal = row.href
          ? `<a href="${escapeHtml(row.href)}" style="color:#088F8B;text-decoration:none;font-weight:600;">${escapeHtml(row.value)}</a>`
          : escapeHtml(row.value);
        return `<tr>
          <td width="38%" valign="top" style="padding:11px 16px;${borderTop}font-size:12px;font-weight:600;color:#526A68;letter-spacing:0.01em;">
            ${escapeHtml(row.label)}
          </td>
          <td width="62%" valign="top" style="padding:11px 16px;${borderTop}font-size:13px;font-weight:600;color:#051919;${valueFont}text-align:right;word-break:break-word;">
            ${renderedVal}
          </td>
        </tr>`;
      })
      .join("")}
  </table>`;
}

function renderNoteCallout(
  label: string,
  text: string,
  tone: "mint" | "blush" | "canvas" = "canvas"
): string {
  const styles = {
    mint: { bg: "#ECF8F5", border: "#B8E6D8", title: "#072E2D", body: "#0F2423" },
    blush: { bg: "#FFEDF3", border: "#F6D5E0", title: "#051919", body: "#263635" },
    canvas: { bg: "#FAFDFC", border: "#DCEAE6", title: "#526A68", body: "#051919" },
  }[tone];

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0;background-color:${styles.bg};border:1px solid ${styles.border};border-radius:12px;">
    <tr>
      <td style="padding:14px 16px;">
        <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:${styles.title};">${escapeHtml(label)}</p>
        <p style="margin:0;font-size:13px;line-height:1.55;color:${styles.body};">${escapeHtml(text)}</p>
      </td>
    </tr>
  </table>`;
}

function renderPrimaryButton(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px;">
    <tr>
      <td align="center" style="border-radius:999px;background-color:#051919;">
        <a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:13px;font-weight:700;color:#56DFCF;text-decoration:none;letter-spacing:-0.01em;border-radius:999px;">
          ${escapeHtml(label)} &rarr;
        </a>
      </td>
    </tr>
  </table>`;
}

/**
 * Modern, slick Linear/Stripe-inspired HTML email layout in EVInstallConnect's brand palette.
 */
function wrapHtmlEmail(options: {
  preheader: string;
  eyebrow: string;
  title: string;
  referenceId?: string;
  bodyHtml: string;
  footerNote?: string;
}): string {
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${escapeHtml(options.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F3F8F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,Helvetica,Arial,sans-serif;color:#051919;-webkit-font-smoothing:antialiased;">
  <!-- Hidden inbox preheader -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    ${escapeHtml(options.preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F3F8F6;">
    <tr>
      <td align="center" style="padding:32px 16px 40px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
          <!-- Top Brand Bar (Clean floating wordmark, no black box) -->
          <tr>
            <td style="padding:0 4px 18px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="${escapeHtml(siteConfig.domain)}" style="text-decoration:none;display:inline-block;">
                      <span style="display:inline-block;vertical-align:middle;margin-right:8px;">
                        <span style="display:block;width:16px;height:3px;background-color:#051919;border-radius:1px;margin-bottom:2px;margin-left:3px;"></span>
                        <span style="display:block;width:18px;height:3px;background-color:#0ABAB5;border-radius:1px;margin-bottom:2px;margin-left:5px;"></span>
                        <span style="display:block;width:15px;height:3px;background-color:#051919;border-radius:1px;"></span>
                      </span>
                      <span style="vertical-align:middle;font-size:17px;font-weight:800;letter-spacing:-0.03em;color:#051919;">EVInstall<span style="color:#088F8B;">Connect</span></span>
                    </a>
                  </td>
                  ${
                    options.referenceId
                      ? `<td align="right" valign="middle">
                          <span style="display:inline-block;padding:4px 10px;background-color:#FFFFFF;border:1px solid #DCEAE6;border-radius:999px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;font-weight:700;color:#072E2D;">
                            ${escapeHtml(options.referenceId)}
                          </span>
                        </td>`
                      : ""
                  }
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Crisp Email Card -->
          <tr>
            <td style="background-color:#FFFFFF;border:1px solid #DCEAE6;border-radius:16px;overflow:hidden;box-shadow:0 12px 32px -18px rgba(5,25,25,0.12);">
              <!-- Top Teal Accent Hairline -->
              <div style="height:4px;background:linear-gradient(90deg,#051919 0%,#0ABAB5 55%,#56DFCF 100%);line-height:4px;font-size:4px;">&nbsp;</div>

              <!-- Title Block -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="padding:28px 32px 0;">
                    <span style="display:inline-block;padding:4px 10px;background-color:#ECF8F5;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#088F8B;">
                      ${escapeHtml(options.eyebrow)}
                    </span>
                    <h1 style="margin:12px 0 0;font-size:24px;font-weight:800;line-height:1.2;letter-spacing:-0.03em;color:#051919;">
                      ${escapeHtml(options.title)}
                    </h1>
                  </td>
                </tr>

                <!-- Body Content -->
                <tr>
                  <td style="padding:18px 32px 30px;font-size:14px;line-height:1.65;color:#26403F;">
                    ${options.bodyHtml}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Clean Footer -->
          <tr>
            <td style="padding:20px 8px 0;text-align:center;">
              ${
                options.footerNote
                  ? `<p style="margin:0 0 10px;font-size:12px;line-height:1.5;color:#526A68;">${escapeHtml(options.footerNote)}</p>`
                  : ""
              }
              <p style="margin:0;font-size:11px;line-height:1.6;color:#6E8583;">
                &copy; ${year} ${escapeHtml(siteConfig.name)} &middot; Independent UK EV Charger Installer Directory<br/>
                <a href="${escapeHtml(siteConfig.domain)}" style="color:#088F8B;text-decoration:none;font-weight:600;">evinstallconnect.com</a>
                &nbsp;&middot;&nbsp;
                <a href="mailto:${escapeHtml(siteConfig.contactEmail)}" style="color:#526A68;text-decoration:none;">${escapeHtml(siteConfig.contactEmail)}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendTransactionalEmail(
  message: EmailMessage
): Promise<{
  delivered: boolean;
  channel: "cloudflare-email" | "log-only";
  error?: string;
}> {
  const binding = await resolveSendEmailBinding();
  if (binding) {
    try {
      const result = await binding.send({
        from: parseEmailFrom(),
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
        ...(message.replyTo ? { replyTo: message.replyTo } : {}),
      });
      console.info(
        JSON.stringify({
          event: "cloudflare_email_sent",
          messageId:
            result && typeof result === "object" && "messageId" in result
              ? result.messageId ?? null
              : null,
          subject: message.subject,
        })
      );
      return { delivered: true, channel: "cloudflare-email" };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      console.error(
        JSON.stringify({
          event: "cloudflare_email_error",
          message: errMsg,
          subject: message.subject,
        })
      );
      return {
        delivered: false,
        channel: "cloudflare-email",
        error: errMsg,
      };
    }
  }

  console.info(
    JSON.stringify({
      event: "email_log_only",
      to: message.to,
      subject: message.subject,
    })
  );
  return { delivered: false, channel: "log-only", error: "EMAIL binding unavailable outside Cloudflare Workers" };
}

export async function dispatchQuoteNotifications(params: {
  referenceId: string;
  postcode: string;
  propertyType: string;
  installationType: string;
  preferredBrand: string;
  timeframe: string;
  fullName: string;
  email: string;
  phone: string;
  projectNotes?: string | null;
  matchedInstallers: Array<{ installer: InstallerRecord; score: number }>;
}): Promise<DispatchSummary> {
  const emailBinding = await resolveSendEmailBinding();
  const hasWebhook = Boolean(process.env.NOTIFICATION_WEBHOOK_URL?.trim());

  if (siteConfig.isDemoMode) {
    console.info(
      JSON.stringify({
        event: "notification_skipped_demo_mode",
        type: "quote_request",
        referenceId: params.referenceId,
        matchedCount: params.matchedInstallers.length,
      })
    );
    return { channel: "log-only", delivered: false };
  }

  const matchedListText =
    params.matchedInstallers.length > 0
      ? params.matchedInstallers
          .map(
            ({ installer, score }) =>
              `- ${installer.name} (${installer.cityName}, match score ${score})`
          )
          .join("\n")
      : "None automatically matched yet (manual review required).";

  const matchedCardsHtml =
    params.matchedInstallers.length > 0
      ? `<p style="margin:20px 0 10px;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#526A68;">Matched Local Installers (${params.matchedInstallers.length} of 3 max)</p>
         <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0 8px;">
           ${params.matchedInstallers
             .map(({ installer }) => {
               const profileUrl = `${siteConfig.domain}/installers/${installer.slug}`;
               const badge = installer.verification
                 .certificationIndependentlyVerified
                 ? `<span style="display:inline-block;padding:2px 8px;background-color:#ADEED9;color:#051919;border-radius:999px;font-size:11px;font-weight:700;">Verified</span>`
                 : `<span style="display:inline-block;padding:2px 8px;background-color:#ECF8F5;color:#088F8B;border-radius:999px;font-size:11px;font-weight:700;">Local Pro</span>`;
               return `<tr>
                 <td style="padding:14px 16px;background-color:#FAFDFC;border:1px solid #DCEAE6;border-radius:12px;">
                   <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                     <tr>
                       <td valign="middle">
                         <p style="margin:0;font-size:14px;font-weight:700;color:#051919;">${escapeHtml(installer.name)}</p>
                         <p style="margin:3px 0 0;font-size:12px;color:#526A68;">${escapeHtml(installer.cityName)} &middot; ${badge}</p>
                       </td>
                       <td align="right" valign="middle">
                         <a href="${escapeHtml(profileUrl)}" style="font-size:12px;font-weight:700;color:#088F8B;text-decoration:none;white-space:nowrap;">View profile &rarr;</a>
                       </td>
                     </tr>
                   </table>
                 </td>
               </tr>`;
             })
             .join("")}
         </table>`
      : renderNoteCallout(
          "Manual Regional Matching",
          "Our UK team is reviewing verified local contractors covering your postcode and will follow up shortly.",
          "mint"
        );

  const tasks: Array<Promise<boolean>> = [];

  if (emailBinding) {
    // 1. Admin ops alert
    tasks.push(
      sendViaCloudflareEmail(emailBinding, {
        to: getAdminNotificationEmail(),
        replyTo: params.email,
        subject: `[Quote ${params.referenceId}] ${params.postcode} — ${formatLabelValue(params.installationType)}`,
        text: [
          `New EV charger quote enquiry (${params.referenceId})`,
          `Customer: ${params.fullName} (${params.email}, ${params.phone})`,
          `Postcode: ${params.postcode}`,
          `Property: ${params.propertyType}`,
          `Installation: ${params.installationType}`,
          `Brand preference: ${params.preferredBrand}`,
          `Timeframe: ${params.timeframe}`,
          params.projectNotes ? `Notes: ${params.projectNotes}` : "",
          "",
          `Matched installers:\n${matchedListText}`,
          "",
          `Review in admin console: ${siteConfig.domain}/admin`,
        ]
          .filter(Boolean)
          .join("\n"),
        html: wrapHtmlEmail({
          preheader: `New quote request in ${params.postcode} from ${params.fullName} (${params.matchedInstallers.length} matched)`,
          eyebrow: "New Quote Enquiry",
          title: `Quote request for ${params.postcode}`,
          referenceId: params.referenceId,
          bodyHtml: `
            <p style="margin:0 0 12px;">A new UK EV charger installation quote has been submitted and logged in D1.</p>
            ${renderDetailGrid([
              { label: "Customer", value: params.fullName },
              {
                label: "Email",
                value: params.email,
                href: `mailto:${params.email}`,
              },
              {
                label: "Phone",
                value: params.phone,
                mono: true,
                href: `tel:${params.phone.replace(/\s+/g, "")}`,
              },
              { label: "UK Postcode", value: params.postcode, mono: true },
              {
                label: "Installation",
                value: `${formatLabelValue(params.installationType)} · ${formatLabelValue(params.propertyType)}`,
              },
              {
                label: "Preferred Charger",
                value: formatLabelValue(params.preferredBrand),
              },
              {
                label: "Timeframe",
                value: formatLabelValue(params.timeframe),
              },
            ])}
            ${
              params.projectNotes
                ? renderNoteCallout("Project Notes", params.projectNotes, "canvas")
                : ""
            }
            ${matchedCardsHtml}
            ${renderPrimaryButton("Open in Admin Workbench", `${siteConfig.domain}/admin`)}
          `,
          footerNote:
            "Reply directly to this email to respond to the customer.",
        }),
      })
    );

    // 2. Customer receipt confirmation
    tasks.push(
      sendViaCloudflareEmail(emailBinding, {
        to: params.email,
        replyTo: siteConfig.contactEmail,
        subject: `Quote request received (${params.referenceId}) — ${siteConfig.name}`,
        text: [
          `Hi ${params.fullName},`,
          "",
          `We have received your UK EV charger installation quote request (${params.referenceId}) for postcode ${params.postcode}.`,
          "",
          params.matchedInstallers.length > 0
            ? `Matched local installers (up to 3 max):\n${matchedListText}`
            : "Our operations team is reviewing local UK contractors covering your postcode.",
          "",
          "Your details are never sold to call centres or lead brokers. Reply to this email anytime if you need to update your request.",
          "",
          `— ${siteConfig.name}`,
        ].join("\n"),
        html: wrapHtmlEmail({
          preheader: `We received your EV charger quote request (${params.referenceId}) for ${params.postcode}.`,
          eyebrow: "Request Confirmed",
          title: "Your EV charger quote request is in",
          referenceId: params.referenceId,
          bodyHtml: `
            <p style="margin:0 0 12px;">Hi ${escapeHtml(params.fullName)},</p>
            <p style="margin:0 0 12px;">Thanks for using <strong>${escapeHtml(siteConfig.name)}</strong>. We have logged your installation request for <strong>${escapeHtml(params.postcode)}</strong> and capped introductions at a maximum of 3 local UK contractors.</p>
            ${renderDetailGrid([
              { label: "Postcode", value: params.postcode, mono: true },
              {
                label: "Installation",
                value: `${formatLabelValue(params.installationType)} · ${formatLabelValue(params.propertyType)}`,
              },
              {
                label: "Charger Brand",
                value: formatLabelValue(params.preferredBrand),
              },
              {
                label: "Target Timeframe",
                value: formatLabelValue(params.timeframe),
              },
            ])}
            ${matchedCardsHtml}
            ${renderNoteCallout(
              "No Call-Centre Spam Guarantee",
              "EVInstallConnect never auctions your phone number or sells your enquiry to national brokers. You contract directly with whichever installer you choose.",
              "blush"
            )}
            ${renderPrimaryButton("Browse UK EV Guides & Costs", `${siteConfig.domain}/guides`)}
          `,
          footerNote:
            "Need to update your postcode, charger choice, or cancel this request? Just reply to this email.",
        }),
      })
    );

    // 3. Lead dispatch to matched non-demo live installers with confirmed email
    for (const { installer } of params.matchedInstallers) {
      if (!installer.isDemoRecord && installer.contact.emailDisplay) {
        tasks.push(
          sendViaCloudflareEmail(emailBinding, {
            to: installer.contact.emailDisplay,
            replyTo: params.email,
            subject: `New EV charger quote lead in ${params.postcode} (${params.referenceId})`,
            text: [
              `Hello ${installer.name},`,
              "",
              `A customer in ${params.postcode} requested an EV charger installation quote via ${siteConfig.name} (Reference ${params.referenceId}).`,
              `Customer: ${params.fullName}`,
              `Email: ${params.email}`,
              `Phone: ${params.phone}`,
              `Installation: ${params.installationType} (${params.propertyType})`,
              `Preferred brand: ${params.preferredBrand}`,
              `Timeframe: ${params.timeframe}`,
              params.projectNotes ? `Project notes: ${params.projectNotes}` : "",
              "",
              "Reply directly to this email to contact the customer.",
            ]
              .filter(Boolean)
              .join("\n"),
            html: wrapHtmlEmail({
              preheader: `Direct UK EV installation lead in ${params.postcode} — ${formatLabelValue(params.installationType)} (${params.preferredBrand})`,
              eyebrow: "Direct Installer Lead",
              title: `New installation enquiry in ${params.postcode}`,
              referenceId: params.referenceId,
              bodyHtml: `
                <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(installer.name)}</strong>,</p>
                <p style="margin:0 0 12px;">A customer in <strong>${escapeHtml(params.postcode)}</strong> matched with your ${escapeHtml(installer.cityName)} coverage area on ${escapeHtml(siteConfig.name)}. This enquiry is capped at a maximum of 3 local installers.</p>
                ${renderDetailGrid([
                  { label: "Customer", value: params.fullName },
                  {
                    label: "Email",
                    value: params.email,
                    href: `mailto:${params.email}`,
                  },
                  {
                    label: "Phone",
                    value: params.phone,
                    mono: true,
                    href: `tel:${params.phone.replace(/\s+/g, "")}`,
                  },
                  { label: "Postcode", value: params.postcode, mono: true },
                  {
                    label: "Scope",
                    value: `${formatLabelValue(params.installationType)} · ${formatLabelValue(params.propertyType)}`,
                  },
                  {
                    label: "Preferred Brand",
                    value: formatLabelValue(params.preferredBrand),
                  },
                  {
                    label: "Timeframe",
                    value: formatLabelValue(params.timeframe),
                  },
                ])}
                ${
                  params.projectNotes
                    ? renderNoteCallout(
                        "Customer Notes",
                        params.projectNotes,
                        "canvas"
                      )
                    : ""
                }
                ${renderPrimaryButton("Reply Directly to Customer", `mailto:${params.email}?subject=${encodeURIComponent(`EV Charger Quote (${params.postcode}) — ${installer.name}`)}`)}
              `,
              footerNote: `Sent because your listing covers ${installer.cityName}. Manage or update your listing anytime at ${siteConfig.domain}/installers/${installer.slug}`,
            }),
          })
        );
      }
    }
  }

  if (hasWebhook) {
    tasks.push(
      sendViaWebhook("quote.created", {
        referenceId: params.referenceId,
        postcode: params.postcode,
        propertyType: params.propertyType,
        installationType: params.installationType,
        preferredBrand: params.preferredBrand,
        timeframe: params.timeframe,
        matchedSlugs: params.matchedInstallers.map((m) => m.installer.slug),
      })
    );
  }

  if (tasks.length === 0) {
    console.info(
      JSON.stringify({
        event: "notification_log_only",
        type: "quote_request",
        referenceId: params.referenceId,
      })
    );
    return { channel: "log-only", delivered: false };
  }

  const results = await Promise.allSettled(tasks);
  const delivered = results.some(
    (r) => r.status === "fulfilled" && r.value === true
  );
  return {
    channel: emailBinding ? "cloudflare-email" : "webhook",
    delivered,
  };
}

export async function dispatchAdminAlert(params: {
  event: "registration.created" | "claim.created" | "contact.created";
  referenceId: string;
  subject: string;
  summaryLines: string[];
  replyTo: string;
  recipientConfirmation?: {
    to: string;
    name: string;
    subject: string;
    message: string;
  };
}): Promise<DispatchSummary> {
  const emailBinding = await resolveSendEmailBinding();
  const hasWebhook = Boolean(process.env.NOTIFICATION_WEBHOOK_URL?.trim());

  if (siteConfig.isDemoMode) {
    console.info(
      JSON.stringify({
        event: "notification_skipped_demo_mode",
        type: params.event,
        referenceId: params.referenceId,
      })
    );
    return { channel: "log-only", delivered: false };
  }

  const eyebrowMap = {
    "registration.created": "Installer Registration",
    "claim.created": "Ownership Claim",
    "contact.created": "Contact Message",
  } as const;

  // Convert "Key: Value" lines into a clean key-value detail grid, keeping free-form text in a callout
  const gridRows: Array<{ label: string; value: string }> = [];
  const freeLines: string[] = [];
  for (const line of params.summaryLines) {
    const idx = line.indexOf(":");
    if (idx > 0 && idx < 28) {
      const label = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      if (label.toLowerCase() === "message" || value.length > 90) {
        freeLines.push(`${label}: ${value}`);
      } else {
        gridRows.push({ label, value });
      }
    } else if (line.trim()) {
      freeLines.push(line.trim());
    }
  }

  const tasks: Array<Promise<boolean>> = [];

  if (emailBinding) {
    tasks.push(
      sendViaCloudflareEmail(emailBinding, {
        to: getAdminNotificationEmail(),
        replyTo: params.replyTo,
        subject: params.subject,
        text: [
          ...params.summaryLines,
          "",
          `Review in admin console: ${siteConfig.domain}/admin`,
        ].join("\n"),
        html: wrapHtmlEmail({
          preheader: params.summaryLines.slice(0, 2).join(" · "),
          eyebrow: eyebrowMap[params.event],
          title: params.subject,
          referenceId: params.referenceId,
          bodyHtml: `
            ${renderDetailGrid(gridRows)}
            ${
              freeLines.length > 0
                ? renderNoteCallout("Details", freeLines.join("\n"), "canvas")
                : ""
            }
            ${renderPrimaryButton("Review in Admin Workbench", `${siteConfig.domain}/admin`)}
          `,
          footerNote: "Reply directly to this email to contact the sender.",
        }),
      })
    );

    if (params.recipientConfirmation) {
      const rc = params.recipientConfirmation;
      tasks.push(
        sendViaCloudflareEmail(emailBinding, {
          to: rc.to,
          replyTo: siteConfig.contactEmail,
          subject: rc.subject,
          text: `Hi ${rc.name},\n\n${rc.message}\n\nReference: ${params.referenceId}\n\n— ${siteConfig.name}`,
          html: wrapHtmlEmail({
            preheader: rc.message.slice(0, 120),
            eyebrow: eyebrowMap[params.event],
            title: rc.subject,
            referenceId: params.referenceId,
            bodyHtml: `
              <p style="margin:0 0 12px;">Hi ${escapeHtml(rc.name)},</p>
              <p style="margin:0 0 14px;">${escapeHtml(rc.message)}</p>
              ${renderDetailGrid([
                { label: "Reference ID", value: params.referenceId, mono: true },
                { label: "Status", value: "Queued for verification" },
              ])}
              ${renderNoteCallout(
                "What happens next",
                "Our UK verification team reviews submissions during business hours and will contact you if any scheme or company details need confirmation.",
                "mint"
              )}
              ${renderPrimaryButton("Visit EVInstallConnect", siteConfig.domain)}
            `,
            footerNote:
              "Have extra information to add? Simply reply to this email with your reference ID.",
          }),
        })
      );
    }
  }

  if (hasWebhook) {
    tasks.push(
      sendViaWebhook(params.event, {
        referenceId: params.referenceId,
        subject: params.subject,
        summary: params.summaryLines,
      })
    );
  }

  if (tasks.length === 0) {
    console.info(
      JSON.stringify({
        event: "notification_log_only",
        type: params.event,
        referenceId: params.referenceId,
      })
    );
    return { channel: "log-only", delivered: false };
  }

  const results = await Promise.allSettled(tasks);
  const delivered = results.some(
    (r) => r.status === "fulfilled" && r.value === true
  );
  return {
    channel: emailBinding ? "cloudflare-email" : "webhook",
    delivered,
  };
}
