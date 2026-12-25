import "./env";
import { db, type BusinessRow } from "./db";
import { encryptText } from "./security";
import { sendAgentMail } from "./agentmail";
import { formatMoney, formatPct } from "../shared/calc";
import type {
  AnalysisReport,
  BusinessInput,
  EmailResult,
  Metrics,
} from "../shared/types";

export function getEmailMeta(): { emailReady: boolean; emailFrom: string | null } {
  const agentMailKey = process.env.AGENTMAIL_API_KEY;
  if (agentMailKey) {
    return {
      emailReady: true,
      emailFrom: process.env.AGENTMAIL_INBOX || "Busyness agent inbox (AgentMail)",
    };
  }
  const key = process.env.RESEND_API_KEY;
  return {
    emailReady: Boolean(key),
    emailFrom: key ? process.env.EMAIL_FROM || "Busyness <onboarding@resend.dev>" : null,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function statusLabel(status: string): string {
  if (status === "gross-loss") return "Loses money on every sale";
  if (status === "net-loss") return "Loses money after full costs";
  if (status === "thin") return "Thin margin";
  return "Healthy";
}

export interface ReportEmailInput {
  businessName: string;
  recipientEmail: string;
  advisorName: string;
  input: BusinessInput;
  metrics: Metrics;
  report: AnalysisReport;
  shareUrl: string;
  meetingLink: string;
}

export function buildReportEmail(data: ReportEmailInput): { subject: string; html: string; text: string } {
  const { businessName, advisorName, input, metrics: m, report, shareUrl, meetingLink } = data;
  const c = input.currency;
  const money = (n: number) => formatMoney(n, c);
  const profitText = m.netProfit >= 0 ? `${money(m.netProfit)} profit` : `${money(Math.abs(m.netProfit))} loss`;
  const subject = `${businessName}: ${profitText} — your growth teardown`;

  const findings = report.criticalFindings.slice(0, 3);
  const products = [...m.products].sort((a, b) => a.netProfit - b.netProfit).slice(0, 6);
  const actions = report.actionPlan.slice(0, 3);
  const recommendation = report.executiveBrief.whatToAcquire.slice(0, 2);

  const kpiCell = (label: string, value: string, color = "#fff6ee") => `
    <td width="50%" style="padding:8px;vertical-align:top;">
      <div style="background:#150b05;border:1px solid #3a2414;border-radius:14px;padding:16px 18px;">
        <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#c9ad95;font-weight:700;">${escapeHtml(label)}</div>
        <div style="font-size:24px;line-height:1.2;font-weight:800;color:${color};margin-top:8px;">${escapeHtml(value)}</div>
      </div>
    </td>`;

  const findingHtml = findings
    .map(
      (f) => `
      <tr>
        <td style="padding:0 0 12px 0;">
          <div style="border-left:3px solid ${f.severity === "critical" ? "#ff4500" : f.severity === "warning" ? "#ffb347" : "#ff9f1a"};padding:2px 0 2px 14px;">
            <div style="font-size:15px;font-weight:700;color:#fff6ee;margin-bottom:4px;">${escapeHtml(f.title)}</div>
            <div style="font-size:14px;line-height:1.6;color:#d8c4b2;">${escapeHtml(f.detail)}</div>
          </div>
        </td>
      </tr>`,
    )
    .join("");

  const productRows = products
    .map((p) => {
      const color = p.status === "healthy" ? "#ff9f1a" : p.status === "thin" ? "#ffb347" : "#ff4500";
      return `<tr>
        <td style="padding:10px 8px;border-bottom:1px solid #2a1a0f;color:#f8efe6;font-weight:600;">${escapeHtml(p.name)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #2a1a0f;color:#e4d3c3;text-align:right;">${escapeHtml(money(p.revenue))}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #2a1a0f;text-align:right;color:${p.netProfit < 0 ? "#ff4500" : "#ff9f1a"};font-weight:700;">${escapeHtml(money(p.netProfit))}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #2a1a0f;text-align:right;color:${color};font-size:12px;font-weight:700;">${escapeHtml(statusLabel(p.status))}</td>
      </tr>`;
    })
    .join("");

  const actionHtml = actions
    .map(
      (a, i) => `
      <tr>
        <td style="padding:0 0 12px 0;">
          <div style="background:#150b05;border:1px solid #3a2414;border-radius:14px;padding:14px 16px;">
            <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#ff7a00;font-weight:800;margin-bottom:5px;">${i + 1}. ${escapeHtml(a.horizon)}</div>
            <div style="font-size:15px;font-weight:700;color:#fff6ee;margin-bottom:4px;">${escapeHtml(a.title)}</div>
            <div style="font-size:14px;line-height:1.6;color:#d8c4b2;">${escapeHtml(a.detail)}</div>
          </div>
        </td>
      </tr>`,
    )
    .join("");

  const acquireHtml = recommendation
    .map(
      (a) => `<li style="margin:0 0 8px 0;color:#e4d3c3;line-height:1.6;"><strong style="color:#fff6ee;">${escapeHtml(a.item)}</strong> — ${escapeHtml(a.why)} <span style="color:#c9ad95;">(${escapeHtml(a.budget)})</span></li>`,
    )
    .join("");

  const meetingBlock = meetingLink
    ? `<a href="${escapeHtml(meetingLink)}" style="display:inline-block;margin:6px 8px 6px 0;padding:13px 22px;background:#ff7a00;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:800;font-size:14px;">Book the review call</a>`
    : `<div style="color:#c9ad95;font-size:13px;margin-top:8px;">Reply to this email to book your review call.</div>`;

  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#050200;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#fff3e6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#050200;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="620" cellspacing="0" cellpadding="0" style="width:100%;max-width:620px;background:#0b0502;border:1px solid #3a2414;border-radius:20px;overflow:hidden;">
        <tr><td style="padding:26px 28px 12px 28px;">
          <div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#ff7a00;font-weight:800;">Busyness</div>
          <div style="font-size:12px;color:#c9ad95;margin-top:4px;">Growth teardown prepared by ${escapeHtml(advisorName)}</div>
        </td></tr>
        <tr><td style="padding:8px 28px 4px 28px;">
          <h1 style="margin:0;font-size:28px;line-height:1.2;color:#fff6ee;font-weight:800;">${escapeHtml(businessName)}</h1>
          <p style="margin:10px 0 0 0;font-size:13px;color:#c9ad95;">${escapeHtml(input.sector)} · ${escapeHtml(input.country)} · Health score ${m.healthScore}/100 (${escapeHtml(m.healthLabel)})</p>
        </td></tr>
        <tr><td style="padding:16px 28px 4px 28px;">
          <p style="margin:0;font-size:15px;line-height:1.7;color:#e4d3c3;">${escapeHtml(report.executiveSummary)}</p>
        </td></tr>
        <tr><td style="padding:18px 20px 4px 20px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>${kpiCell("Revenue", money(m.totalRevenue))}${kpiCell("Net profit after tax", money(m.netProfit), m.netProfit >= 0 ? "#ff9f1a" : "#ff4500")}</tr>
            <tr>${kpiCell("Free cash flow", money(m.freeCashFlow), m.freeCashFlow >= 0 ? "#ff9f1a" : "#ff4500")}${kpiCell("Cash runway", m.cashRunwayLabel)}</tr>
            <tr>${kpiCell("Gross margin", formatPct(m.grossMarginPct))}${kpiCell("Marketing MER", m.marketing.mer === null ? "Not measured" : `${m.marketing.mer.toFixed(2)}x`)}</tr>
          </table>
        </td></tr>
        <tr><td style="padding:14px 28px 0 28px;">
          <h2 style="margin:0 0 12px 0;font-size:17px;color:#fff6ee;">What we found</h2>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${findingHtml}</table>
        </td></tr>
        <tr><td style="padding:12px 28px 0 28px;">
          <h2 style="margin:0 0 10px 0;font-size:17px;color:#fff6ee;">Product profit check</h2>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;">
            <tr>
              <th align="left" style="padding:0 8px 8px 8px;color:#c9ad95;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Product</th>
              <th align="right" style="padding:0 8px 8px 8px;color:#c9ad95;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Revenue</th>
              <th align="right" style="padding:0 8px 8px 8px;color:#c9ad95;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Profit</th>
              <th align="right" style="padding:0 8px 8px 8px;color:#c9ad95;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Verdict</th>
            </tr>
            ${productRows}
          </table>
          <p style="font-size:11px;line-height:1.5;color:#a58a74;margin:8px 0 0 0;">Profit is fully loaded and before tax. Overhead, marketing, depreciation, and interest are allocated by revenue share.</p>
        </td></tr>
        <tr><td style="padding:20px 28px 0 28px;">
          <h2 style="margin:0 0 12px 0;font-size:17px;color:#fff6ee;">What to fix first</h2>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${actionHtml}</table>
        </td></tr>
        <tr><td style="padding:6px 28px 0 28px;">
          <h2 style="margin:0 0 8px 0;font-size:17px;color:#fff6ee;">What leadership should approve</h2>
          <ul style="margin:0;padding-left:18px;font-size:14px;">${acquireHtml}</ul>
        </td></tr>
        <tr><td style="padding:22px 28px 8px 28px;">
          <div style="background:#120904;border:1px solid #3a2414;border-radius:16px;padding:18px 20px;">
            <div style="font-size:15px;font-weight:700;color:#fff6ee;margin-bottom:8px;">See the full live dashboard</div>
            <div style="font-size:13px;line-height:1.6;color:#d3bba6;margin-bottom:8px;">Interactive charts, KPI truths, X-Ray Signals, marketing plan, and a 14-day action plan.</div>
            <a href="${escapeHtml(shareUrl)}" style="display:inline-block;margin:6px 8px 6px 0;padding:13px 22px;background:#fff3e6;color:#0b0502;text-decoration:none;border-radius:10px;font-weight:800;font-size:14px;">Open your dashboard</a>
            ${meetingBlock}
          </div>
        </td></tr>
        <tr><td style="padding:10px 28px 26px 28px;">
          <p style="margin:0 0 8px 0;font-size:14px;line-height:1.6;color:#e4d3c3;">${escapeHtml(report.executiveBrief.closeLine)}</p>
          <p style="margin:0;font-size:12px;color:#c9ad95;">${escapeHtml(advisorName)} · Growth partner</p>
          <p style="margin:10px 0 0 0;font-size:11px;line-height:1.5;color:#a58a74;">This dashboard link is private. Please do not forward it. Figures come from the data provided and are estimates for decision support, not audited accounts. You received this email because you asked ${escapeHtml(advisorName)} for a business review.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    `${businessName} — Growth teardown prepared by ${advisorName}`,
    `${input.sector} · ${input.country} · Health score ${m.healthScore}/100 (${m.healthLabel})`,
    "",
    report.executiveSummary,
    "",
    "KEY NUMBERS",
    `Revenue: ${money(m.totalRevenue)}`,
    `Net profit after tax: ${money(m.netProfit)}`,
    `Free cash flow: ${money(m.freeCashFlow)}`,
    `Cash runway: ${m.cashRunwayLabel}`,
    `Gross margin: ${formatPct(m.grossMarginPct)}`,
    "",
    "WHAT WE FOUND",
    ...findings.map((f) => `- ${f.title}: ${f.detail}`),
    "",
    "PRODUCT PROFIT CHECK (fully loaded, before tax)",
    ...products.map((p) => `- ${p.name}: revenue ${money(p.revenue)}, profit ${money(p.netProfit)} — ${statusLabel(p.status)}`),
    "",
    "WHAT TO FIX FIRST",
    ...actions.map((a, i) => `${i + 1}. [${a.horizon}] ${a.title}: ${a.detail}`),
    "",
    "WHAT LEADERSHIP SHOULD APPROVE",
    ...recommendation.map((a) => `- ${a.item}: ${a.why} (${a.budget})`),
    "",
    `Open your live dashboard: ${shareUrl}`,
    meetingLink ? `Book the review call: ${meetingLink}` : "Reply to this email to book your review call.",
    "",
    report.executiveBrief.closeLine,
    `${advisorName} · Growth partner`,
    "",
    "This dashboard link is private. Do not forward it. Figures come from the data provided and are estimates for decision support, not audited accounts.",
  ].join("\n");

  return { subject, html, text };
}

export function buildOtpEmail(opts: {
  code: string;
  purpose: "access" | "reset";
  minutes?: number;
}): { subject: string; html: string; text: string } {
  const minutes = opts.minutes ?? 10;
  const isAccess = opts.purpose === "access";
  const subject = isAccess ? "Your Busyness access code" : "Your Busyness password reset code";
  const heading = isAccess ? "Unlock your review" : "Reset your password";
  const action = isAccess
    ? "Enter this code on the paywall page to unlock your paid report."
    : "Enter this code on the password reset page to set a new password.";
  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#050200;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#fff3e6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr><td align="center">
      <table role="presentation" width="520" cellspacing="0" cellpadding="0" style="width:100%;max-width:520px;background:#0b0502;border:1px solid #3a2414;border-radius:18px;overflow:hidden;">
        <tr><td style="padding:26px 28px 8px 28px;">
          <div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#ff7a00;font-weight:800;">Busyness</div>
          <h1 style="margin:12px 0 0 0;font-size:24px;line-height:1.25;color:#fff6ee;font-weight:800;">${escapeHtml(heading)}</h1>
        </td></tr>
        <tr><td style="padding:14px 28px 4px 28px;">
          <div style="background:#150b05;border:1px solid #3a2414;border-radius:14px;padding:20px;text-align:center;">
            <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#c9ad95;font-weight:700;">Your 6-digit code</div>
            <div style="font-size:36px;line-height:1.2;font-weight:800;letter-spacing:8px;color:#ff9f1a;margin-top:8px;">${escapeHtml(opts.code)}</div>
          </div>
        </td></tr>
        <tr><td style="padding:14px 28px 4px 28px;">
          <p style="margin:0;font-size:15px;line-height:1.6;color:#e4d3c3;">${escapeHtml(action)} The code expires in ${minutes} minutes and can be used once.</p>
        </td></tr>
        <tr><td style="padding:14px 28px 26px 28px;">
          <p style="margin:0;font-size:12px;line-height:1.6;color:#a58a74;">If you did not request this, ignore this email. Do not share this code with anyone.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  const text = [
    `Busyness: ${heading}`,
    "",
    `Your 6-digit code is ${opts.code}.`,
    `${action} The code expires in ${minutes} minutes and can be used once.`,
    "",
    "If you did not request this, ignore this email. Do not share this code with anyone.",
  ].join("\n");
  return { subject, html, text };
}

export async function sendAccessOtpEmail(to: string, code: string): Promise<EmailResult> {
  const mail = buildOtpEmail({ code, purpose: "access" });
  return sendEmail({ to, subject: mail.subject, html: mail.html, text: mail.text });
}

export async function sendPasswordResetEmail(to: string, code: string): Promise<EmailResult> {
  const mail = buildOtpEmail({ code, purpose: "reset" });
  return sendEmail({ to, subject: mail.subject, html: mail.html, text: mail.text });
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}): Promise<EmailResult> {
  // AgentMail inbox first when configured; Resend stays as the fallback.
  if (process.env.AGENTMAIL_API_KEY) {
    return sendAgentMail({ to: params.to, subject: params.subject, html: params.html, text: params.text });
  }
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      status: "not_configured",
      message: "Automated email is not connected. Add AGENTMAIL_API_KEY, or RESEND_API_KEY and EMAIL_FROM, to send reports.",
      to: params.to,
    };
  }
  const from = process.env.EMAIL_FROM || "Busyness <onboarding@resend.dev>";
  try {
    const base = (process.env.RESEND_API_BASE || "https://api.resend.com").replace(/\/$/, "");
    const response = await fetch(`${base}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
        ...(params.replyTo ? { reply_to: params.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await response.json().catch(() => ({}))) as any;
    if (!response.ok) {
      const message =
        data?.message ||
        (response.status === 403
          ? "Resend rejected this recipient. With a test sender, you can only email your own Resend account address. Verify a domain to email clients."
          : "Email provider rejected the request.");
      return { status: "failed", message: String(message).slice(0, 300), to: params.to };
    }
    return { status: "sent", message: "Report email sent.", id: data?.id, to: params.to };
  } catch (error) {
    return {
      status: "failed",
      message: error instanceof Error ? `Email failed: ${error.message}`.slice(0, 300) : "Email failed.",
      to: params.to,
    };
  }
}

export function buildMembershipExpiryEmail(opts: {
  businessName: string;
  ownerName: string;
  planName: string;
  expiresAt: string;
  daysLeft: number;
}): { subject: string; html: string; text: string } {
  const subject = `Your Busyness ${opts.planName} membership ${opts.daysLeft <= 0 ? "has expired" : `expires in ${opts.daysLeft} day${opts.daysLeft === 1 ? "" : "s"}`}`;
  const heading = opts.daysLeft <= 0 ? "Membership expired" : "Membership expiring soon";
  const urgency = opts.daysLeft <= 0
    ? "Your access to the full report has ended. Renew to continue using all features."
    : `Your ${opts.planName} membership expires on ${new Date(opts.expiresAt).toLocaleDateString()}. Renew now to keep uninterrupted access.`;
  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#050200;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#fff3e6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr><td align="center">
      <table role="presentation" width="520" cellspacing="0" cellpadding="0" style="width:100%;max-width:520px;background:#0b0502;border:1px solid #3a2414;border-radius:18px;overflow:hidden;">
        <tr><td style="padding:26px 28px 8px 28px;">
          <div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#ff7a00;font-weight:800;">Busyness</div>
          <h1 style="margin:12px 0 0 0;font-size:24px;line-height:1.25;color:#fff6ee;font-weight:800;">${escapeHtml(heading)}</h1>
        </td></tr>
        <tr><td style="padding:14px 28px 4px 28px;">
          <p style="margin:0;font-size:15px;line-height:1.6;color:#e4d3c3;">Hi ${escapeHtml(opts.ownerName)},</p>
          <p style="margin:12px 0 0 0;font-size:15px;line-height:1.6;color:#e4d3c3;">${escapeHtml(urgency)}</p>
        </td></tr>
        <tr><td style="padding:14px 28px 4px 28px;">
          <div style="background:#150b05;border:1px solid #3a2414;border-radius:14px;padding:16px 18px;">
            <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#c9ad95;font-weight:700;">Business</div>
            <div style="font-size:18px;font-weight:700;color:#fff6ee;margin-top:4px;">${escapeHtml(opts.businessName)}</div>
            <div style="font-size:13px;color:#d8c4b2;margin-top:8px;">Plan: ${escapeHtml(opts.planName)} · Expires: ${escapeHtml(new Date(opts.expiresAt).toLocaleDateString())}</div>
          </div>
        </td></tr>
        <tr><td style="padding:18px 28px 26px 28px;">
          <p style="margin:0;font-size:13px;line-height:1.6;color:#a58a74;">Reply to this email or contact your advisor to renew. Your report data is safe and will be available once you renew.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  const text = [
    `Busyness: ${heading}`,
    "",
    `Hi ${opts.ownerName},`,
    "",
    urgency,
    "",
    `Business: ${opts.businessName}`,
    `Plan: ${opts.planName}`,
    `Expires: ${new Date(opts.expiresAt).toLocaleDateString()}`,
    "",
    "Reply to this email or contact your advisor to renew.",
  ].join("\n");
  return { subject, html, text };
}

export function buildAlertEmail(opts: {
  alertType: string;
  businessName: string;
  ownerName: string;
  message: string;
  severity: "critical" | "warning" | "info";
}): { subject: string; html: string; text: string } {
  const color = opts.severity === "critical" ? "#ff4500" : opts.severity === "warning" ? "#ffb347" : "#ff9f1a";
  const subject = `Busyness alert: ${opts.alertType} — ${opts.businessName}`;
  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#050200;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#fff3e6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr><td align="center">
      <table role="presentation" width="520" cellspacing="0" cellpadding="0" style="width:100%;max-width:520px;background:#0b0502;border:1px solid #3a2414;border-radius:18px;overflow:hidden;">
        <tr><td style="padding:26px 28px 8px 28px;">
          <div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#ff7a00;font-weight:800;">Busyness Alert</div>
          <h1 style="margin:12px 0 0 0;font-size:22px;line-height:1.25;color:${color};font-weight:800;">${escapeHtml(opts.alertType)}</h1>
        </td></tr>
        <tr><td style="padding:14px 28px 4px 28px;">
          <p style="margin:0;font-size:15px;line-height:1.6;color:#e4d3c3;">Business: <strong style="color:#fff6ee;">${escapeHtml(opts.businessName)}</strong></p>
          <p style="margin:8px 0 0 0;font-size:15px;line-height:1.6;color:#e4d3c3;">Owner: ${escapeHtml(opts.ownerName)}</p>
        </td></tr>
        <tr><td style="padding:14px 28px 26px 28px;">
          <div style="background:#150b05;border:1px solid #3a2414;border-left:4px solid ${color};border-radius:14px;padding:16px 18px;">
            <p style="margin:0;font-size:14px;line-height:1.6;color:#e4d3c3;">${escapeHtml(opts.message)}</p>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  const text = [
    `Busyness Alert: ${opts.alertType}`,
    "",
    `Business: ${opts.businessName}`,
    `Owner: ${opts.ownerName}`,
    "",
    opts.message,
  ].join("\n");
  return { subject, html, text };
}

export async function sendReportEmail(params: {
  row: BusinessRow;
  userId: string;
  advisorName: string;
  input: BusinessInput;
  metrics: Metrics;
  report: AnalysisReport;
  shareUrl: string;
}): Promise<EmailResult> {
  const { row, userId, advisorName, input, metrics, report, shareUrl } = params;
  const to = input.contactEmail;
  if (!to) {
    return { status: "no_recipient", message: "No report email was provided for this business." };
  }
  const email = buildReportEmail({
    businessName: input.businessName,
    recipientEmail: to,
    advisorName,
    input,
    metrics,
    report,
    shareUrl,
    meetingLink: input.meetingLink,
  });
  const result = await sendEmail({
    to,
    subject: email.subject,
    html: email.html,
    text: email.text,
  });
  try {
    db.query(
      "INSERT INTO emails (id, business_id, user_id, to_enc, subject, status, provider, provider_id, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      crypto.randomUUID(),
      row.id,
      userId,
      encryptText(to),
      email.subject,
      result.status,
      process.env.AGENTMAIL_API_KEY ? "agentmail" : "resend",
      result.id ?? null,
      result.status === "sent" ? null : result.message.slice(0, 300),
      new Date().toISOString(),
    );
  } catch (error) {
    console.error("[Busyness] Could not log email:", error);
  }
  return result;
}
