import "./env";
import { timingSafeEqual } from "node:crypto";
import { join, resolve, sep } from "node:path";
import { existsSync } from "node:fs";
import {
  cleanupExpiredSessions,
  countBusinesses,
  createSession,
  createUser,
  createPasswordReset,
  consumePasswordReset,
  db,
  deleteBusinessRow,
  deleteSession,
  deleteUserAccount,
  findUserByEmail,
  findUserById,
  listAuditLog,
  logAudit,
  setBusinessShareToken,
  updateUserPassword,
  getBusinessRow,
  getBusinessRowByShareToken,
  setBusinessStripeIds,
  getUserBySessionToken,
  hashPassword,
  listBusinessRows,
  listAllBusinessRows,
  listAllUsers,
  getBusinessRowById,
  adminGrantMembership,
  adminRevokeAccess,
  createAdminClientNote,
  listAdminClientNotes,
  deleteAdminClientNote,
  verifyPassword,
  createAccessOtp,
  findValidAccessOtp,
  markAccessOtpUsed,
  setBusinessAccessExpiry,
  type BusinessRow,
  type SessionUser,
} from "./db";
import {
  clientIp,
  decryptJson,
  encryptJson,
  encryptText,
  isSecureRequest,
  parseCookies,
  randomToken,
  otpDigest,
  randomOtp,
  setRequestIp,
  RateLimiter,
  SECURITY_HEADERS,
  SESSION_COOKIE,
  sessionCookie,
} from "./security";
import {
  normalizeWebsite,
  validateBusinessInput,
  validateEmail,
  validateName,
  validatePassword,
  ValidationError,
} from "./validate";
import { scanWebsite } from "./website";
import { getAiMeta } from "./ai";
import { analyzeBusiness, askAnalyst, buildRulesReport } from "./analyst";
import { computeAdminInsights } from "./admin-insights";
import { routeQuestion } from "./agents/orchestrator";
import { getAgentMailMeta, handleAgentMailWebhook } from "./agentmail";
import { getEmailMeta, sendAccessOtpEmail, sendPasswordResetEmail, sendReportEmail, buildMembershipExpiryEmail, sendEmail } from "./email";
import { getOutboundMeta, generateCallBrief, placeOutboundCall, syncOutboundCall, type ProspectSeed } from "./outreach";
import { startAutomations } from "./automations";
import { buildPowerBiPack } from "./export";
import {
  BillingError,
  accessFromRow,
  cancelStripeSubscription,
  createCheckout,
  getAnyBusinessRow,
  getBillingMeta,
  isValidPlan,
  markBusinessPaid,
  updateStripeSubscriptionAutoRenew,
  verifyStripeWebhook,
  validateHandoverToken,
} from "./billing";
import { collectCompetitorChecks } from "./market";
import {
  getGoogleSheetMeta,
  googleSheetKey,
  postClientsToSheet,
  type SheetClient,
} from "./googleSheet";
import {
  emptyInput,
  withInputDefaults,
  type AnalysisReport,
  type BusinessAccess,
  type BusinessDetail,
  type BusinessDetailResponse,
  type BusinessInput,
  type BusinessRecord,
  type LockedBusinessDetail,
  type BusinessSummary,
  type CallBrief,
  type ChatMessage,
  type EmailResult,
  type MetaResponse,
  type OutreachPayload,
  type Prospect,
  type ProspectStatus,
  type SharedReport,
  type WebsiteSnapshot,
} from "../shared/types";
import { computeMetrics, formatMoney, formatPct } from "../shared/calc";

const parsedPort = Number(process.env.PORT);
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
const PUBLIC_DIR = join(process.cwd(), "public");
const limiter = new RateLimiter();
cleanupExpiredSessions();

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extra,
    },
  });
}

function fail(message: string, status = 400, extra: Record<string, string> = {}): Response {
  return json({ error: message }, status, extra);
}

function isProduction(): boolean {
  return process.env.NODE_ENV === "production" || process.env.APP_ENV === "production";
}

/** Local fallback is allowed only on a loopback host with no public app URL. */
function devAdminFallbackAllowed(): boolean {
  if (isProduction()) return false;
  const host = (process.env.HOST || "127.0.0.1").toLowerCase();
  const loopback = host === "127.0.0.1" || host === "localhost" || host === "::1";
  return loopback && !process.env.APP_URL;
}

function expectedAdminCode(): string {
  const configured = (process.env.ADMIN_UNLOCK_CODE || "").trim();
  if (configured) return configured;
  return devAdminFallbackAllowed() ? "ember-test-2026" : "";
}

/** Returns a response when admin access is missing or the code is wrong. */
function adminDenied(req: Request): Response | null {
  const expected = expectedAdminCode();
  if (!expected) {
    return fail("Admin access is not configured. Set ADMIN_UNLOCK_CODE in .env.local.", 503);
  }
  const provided = req.headers.get("x-admin-code") || "";
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return fail("Not allowed.", 403);
  return null;
}

async function readJson(req: Request): Promise<Record<string, unknown>> {
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > 1_000_000) throw new HttpError(413, "Request is too large.");
  const text = await req.text();
  if (text.length > 1_000_000) throw new HttpError(413, "Request is too large.");
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not object");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.");
  }
}

function currentUser(req: Request): SessionUser | null {
  const token = parseCookies(req.headers.get("cookie"))[SESSION_COOKIE];
  return getUserBySessionToken(token);
}

function sessionToken(req: Request): string | undefined {
  return parseCookies(req.headers.get("cookie"))[SESSION_COOKIE];
}

function requireRate(key: string, limit: number, windowMs: number, message: string): void {
  const result = limiter.check(key, limit, windowMs);
  if (!result.ok) throw new HttpError(429, `${message} Try again in ${result.retryAfterSeconds} seconds.`);
}

function advisorName(user: SessionUser): string {
  return user.name || "Your growth partner";
}

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "iftymahirahmed@gmail.com").trim().toLowerCase();
function isAdminUser(user: SessionUser | null): boolean {
  return !!user && user.email.toLowerCase() === ADMIN_EMAIL;
}

function appOrigin(url: URL): string {
  const configured = process.env.APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  return url.origin;
}

function shareLink(origin: string, row: BusinessRow): string | null {
  return row.share_token ? `${origin}/share/${row.share_token}` : null;
}

/** Email the report after access is unlocked; failure never blocks the unlock. */
async function sendUnlockedReportEmail(row: BusinessRow, origin: string): Promise<void> {
  if (!getEmailMeta().emailReady || !row.share_token) return;
  try {
    const detail = decryptRow(row);
    if (!detail.input.contactEmail) return;
    const link = shareLink(origin, row);
    if (!link) return;
    const owner = findUserById(row.user_id);
    await sendReportEmail({
      row,
      userId: row.user_id,
      advisorName: owner?.name || "Your growth partner",
      input: detail.input,
      metrics: detail.metrics,
      report: detail.report,
      shareUrl: link,
    });
  } catch (error) {
    console.error("[Busyness] Unlocked report email failed:", error);
  }
}

function decryptRow(row: BusinessRow): BusinessDetail {
  const input = withInputDefaults(decryptJson<Partial<BusinessInput>>(row.data_enc, emptyInput()));
  const snapshot = decryptJson<WebsiteSnapshot | null>(row.snapshot_enc, null);
  const metrics = computeMetrics(input);
  let report = decryptJson<AnalysisReport | null>(row.analysis_enc, null);
  const fallback = buildRulesReport(input, metrics, snapshot);
  if (!report) report = fallback;
  else if (!report.marketResearch || !report.stakeholderAlignment || !report.executiveBrief) {
    report = {
      ...fallback,
      ...report,
      executiveBrief: report.executiveBrief ?? fallback.executiveBrief,
      marketResearch: report.marketResearch ?? fallback.marketResearch,
      stakeholderAlignment: report.stakeholderAlignment ?? fallback.stakeholderAlignment,
    };
  }
  const business: BusinessRecord = {
    id: row.id,
    name: row.name,
    sector: input.sector,
    country: input.country,
    currencyCode: input.currency,
    website: input.website,
    description: input.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  return {
    business,
    input,
    websiteSnapshot: snapshot,
    metrics,
    report,
    access: accessFromRow(row),
  };
}

function rowAccess(row: BusinessRow): BusinessAccess {
  return accessFromRow(row);
}

function lockedDetail(row: BusinessRow): LockedBusinessDetail {
  const detail = decryptRow(row);
  return {
    locked: true,
    business: detail.business,
    input: detail.input,
    access: rowAccess(row),
  };
}

function getOwnedBusiness(user: SessionUser, id: string): BusinessRow {
  const row = getBusinessRow(user.id, id);
  if (!row) throw new HttpError(404, "Business not found.");
  return row;
}

function absoluteDetail(row: BusinessRow, origin: string, isAdminOwner = false): BusinessDetailResponse {
  const access = isAdminOwner && !rowAccess(row).paid
    ? { tier: "diagnostic" as const, paid: true, planName: "Growth Diagnostic", paidAt: row.paid_at, expiresAt: row.access_expires_at, autoRenew: false }
    : rowAccess(row);
  if (!access.paid) return lockedDetail(row);
  const detail = decryptRow(row);
  const link = shareLink(origin, row);
  const effectiveAccess = isAdminOwner && !rowAccess(row).paid
    ? { tier: "diagnostic" as const, paid: true, planName: "Growth Diagnostic", paidAt: row.paid_at, expiresAt: row.access_expires_at, autoRenew: false }
    : rowAccess(row);
  return { ...detail, access: effectiveAccess, locked: false, shareUrl: link ?? undefined };
}

function requirePaid(row: BusinessRow, isAdminOwner = false): void {
  if (isAdminOwner) return;
  if (!rowAccess(row).paid) {
    throw new HttpError(402, "This review is locked or expired. Choose a paid plan to unlock the full analysis and client tools.");
  }
}

const r2 = (value: number): number => Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;

/** Delete the signed-in account and all its records. Cancel any live Stripe subscription first. */
async function handleAccountDelete(req: Request, url: URL, user: SessionUser): Promise<Response> {
  requireRate(`account-delete:${user.id}`, 5, 10 * 60_000, "Too many account deletion attempts.");
  const body = await readJson(req);
  const password = typeof body.password === "string" ? body.password : "";
  const userRow = findUserById(user.id);
  if (!userRow) return fail("Not signed in.", 401);
  const valid = password.length > 0 ? await verifyPassword(password, userRow.password_hash) : false;
  if (!valid) return fail("Password is incorrect.", 403);
  for (const row of listBusinessRows(user.id)) {
    if (!row.stripe_subscription_id) continue;
    const result = await cancelStripeSubscription(row.stripe_subscription_id);
    if (!result.ok) {
      return fail(
        `Could not cancel the Stripe subscription for ${row.name}: ${result.message} The account was not deleted.`,
        502,
      );
    }
  }
  deleteUserAccount(user.id, user.email);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", 0, isSecureRequest(req, url)) });
}

/** Push all of the signed-in user's client records to their own Google Sheet. */
async function handleGoogleSheetSync(user: SessionUser): Promise<Response> {
  if (!getGoogleSheetMeta().googleSheetReady) {
    return fail("Google Sheet is not connected. Add GOOGLE_SHEET_WEBHOOK_URL and GOOGLE_SHEET_KEY in .env.local.", 503);
  }
  const clients: SheetClient[] = listBusinessRows(user.id).map((row) => {
    const detail = decryptRow(row);
    const m = detail.metrics;
    const mk = m.marketing;
    const access = rowAccess(row);
    return {
      id: row.id,
      businessName: row.name,
      ownerName: user.name,
      ownerEmail: user.email,
      sector: row.sector,
      country: row.country,
      currency: row.currency,
      website: detail.input.website || "",
      description: (detail.input.description || "").slice(0, 1000),
      accessTier: access.tier,
      planName: access.planName,
      paidAt: access.paidAt || "",
      expiresAt: access.expiresAt || "",
      autoRenew: access.autoRenew,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      revenue: r2(m.totalRevenue),
      cogs: r2(m.totalCogs),
      grossProfit: r2(m.grossProfit),
      grossMarginPct: r2(m.grossMarginPct),
      netProfit: r2(m.netProfit),
      netMarginPct: r2(m.netMarginPct),
      ebitda: r2(m.ebitda),
      freeCashFlow: r2(m.freeCashFlow),
      cashBalance: r2(m.cashBalance),
      cashRunwayMonths: m.cashRunwayMonths === null ? null : r2(m.cashRunwayMonths),
      cashRunwayLabel: m.cashRunwayLabel,
      healthScore: m.healthScore,
      healthLabel: m.healthLabel,
      marketingSpend: r2(mk.spend),
      cac: mk.cac === null ? null : r2(mk.cac),
      mer: mk.mer === null ? null : r2(mk.mer),
      conversionRatePct: r2(mk.conversionRatePct),
      productCount: m.products.length,
      lossMakingProducts: m.products.filter((p) => p.netProfit < -0.005).length,
      topFindings: detail.report.criticalFindings
        .slice(0, 5)
        .map((f) => `[${f.severity}] ${f.title}: ${f.detail}`)
        .join("\n")
        .slice(0, 2000),
    };
  });
  const result = await postClientsToSheet({
    key: googleSheetKey(),
    action: "syncClients",
    syncedAt: new Date().toISOString(),
    advisor: { name: user.name, email: user.email },
    clients,
  });
  if (!result.ok) return fail(result.error, 502);
  return json(result);
}

function makeSummary(row: BusinessRow, isAdminOwner = false): BusinessSummary {
  const baseAccess = rowAccess(row);
  const access = isAdminOwner && !baseAccess.paid
    ? { tier: "diagnostic" as const, paid: true, planName: "Growth Diagnostic", paidAt: row.paid_at, expiresAt: row.access_expires_at, autoRenew: false }
    : baseAccess;
  if (!access.paid) {
    return {
      id: row.id,
      name: row.name,
      sector: row.sector as BusinessSummary["sector"],
      country: row.country,
      currency: row.currency,
      netProfit: 0,
      revenue: 0,
      healthScore: 0,
      healthLabel: "Locked",
      updatedAt: row.updated_at,
      locked: true,
      accessTier: "locked",
    };
  }
  const detail = decryptRow(row);
  return {
    id: row.id,
    name: row.name,
    sector: detail.input.sector,
    country: row.country,
    currency: row.currency,
    netProfit: detail.metrics.netProfit,
    revenue: detail.metrics.totalRevenue,
    healthScore: detail.metrics.healthScore,
    healthLabel: detail.metrics.healthLabel,
    updatedAt: row.updated_at,
    locked: false,
    accessTier: access.tier,
  };
}

function contentType(path: string): string {
  if (path.endsWith(".html")) return "text/html; charset=utf-8";
  if (path.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (path.endsWith(".css")) return "text/css; charset=utf-8";
  if (path.endsWith(".svg")) return "image/svg+xml";
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".json")) return "application/json; charset=utf-8";
  if (path.endsWith(".ico")) return "image/x-icon";
  return "application/octet-stream";
}

async function serveFile(relativePath: string, cache = "no-store"): Promise<Response | null> {
  if (relativePath.includes("..") || relativePath.includes("\\") || relativePath.includes("\0") || relativePath.startsWith(".")) {
    return null;
  }
  const filePath = relativePath === "index.html" ? join(process.cwd(), "index.html") : resolve(PUBLIC_DIR, relativePath);
  if (relativePath !== "index.html" && !filePath.startsWith(resolve(PUBLIC_DIR) + sep)) return null;
  const file = Bun.file(filePath);
  if (!(await file.exists())) return null;
  return new Response(file, {
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": contentType(filePath),
      "Cache-Control": cache,
    },
  });
}

async function handleAuth(req: Request, url: URL, path: string): Promise<Response | null> {
  if (path === "/api/auth/register" && req.method === "POST") {
    requireRate(`register:${clientIp(req)}`, 8, 10 * 60_000, "Too many sign-up attempts.");
    const body = await readJson(req);
    const name = validateName(body.name);
    const email = validateEmail(body.email);
    const password = validatePassword(body.password);
    if (findUserByEmail(email)) throw new HttpError(409, "An account with this email already exists. Sign in instead.");
    const passwordHash = await hashPassword(password);
    const user = createUser(name, email, passwordHash);
    const session = createSession(user.id);
    const secure = isSecureRequest(req, url);
    return json(
      { user: { id: user.id, name: user.name, email: user.email } },
      201,
      { "Set-Cookie": sessionCookie(session.token, session.maxAge, secure) },
    );
  }

  if (path === "/api/auth/login" && req.method === "POST") {
    requireRate(`login:${clientIp(req)}`, 12, 10 * 60_000, "Too many sign-in attempts.");
    const body = await readJson(req);
    const email = validateEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    const user = findUserByEmail(email);
    const valid = user ? await verifyPassword(password, user.password_hash) : false;
    if (!user || !valid) throw new HttpError(401, "Email or password is incorrect.");
    const session = createSession(user.id);
    const secure = isSecureRequest(req, url);
    return json(
      { user: { id: user.id, name: user.name, email: user.email } },
      200,
      { "Set-Cookie": sessionCookie(session.token, session.maxAge, secure) },
    );
  }

  if (path === "/api/auth/logout" && req.method === "POST") {
    deleteSession(sessionToken(req));
    return json(
      { ok: true },
      200,
      { "Set-Cookie": sessionCookie("", 0, isSecureRequest(req, url)) },
    );
  }

  if (path === "/api/auth/me" && req.method === "GET") {
    const user = currentUser(req);
    if (!user) return fail("Not signed in.", 401);
    return json({ user });
  }

  if (path === "/api/auth/forgot-password" && req.method === "POST") {
    requireRate(`forgot:${clientIp(req)}`, 6, 10 * 60_000, "Too many reset requests.");
    const body = await readJson(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
    const user = findUserByEmail(email);
    // Always respond ok to avoid email enumeration. Only send if user exists.
    if (user) {
      const code = randomOtp();
      const meta = getEmailMeta();
      if (meta.emailReady) {
        const result = await sendPasswordResetEmail(email, code).catch(() => null);
        if (result && result.status === "sent") {
          createPasswordReset(email, otpDigest(code), 10 * 60_000);
        } else {
          console.error(`[Busyness] Password reset email failed for ${email}: ${result?.message ?? "no response"}`);
        }
      } else if (!isProduction()) {
        createPasswordReset(email, otpDigest(code), 10 * 60_000);
        console.log(`[Busyness] Password reset code for ${email}: ${code}`);
      } else {
        console.error("[Busyness] Password reset requested but email is not configured.");
      }
    }
    return json({ ok: true });
  }

  if (path === "/api/auth/reset-password" && req.method === "POST") {
    requireRate(`reset:${clientIp(req)}`, 10, 10 * 60_000, "Too many reset attempts.");
    const body = await readJson(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
    if (!/^\d{6}$/.test(code)) throw new HttpError(400, "Enter the 6-digit code.");
    const newPassword = validatePassword(password);
    const user = findUserByEmail(email);
    if (!user) throw new HttpError(400, "Invalid code or email.");
    const ok = consumePasswordReset(email, otpDigest(code));
    if (!ok) throw new HttpError(400, "Invalid or expired code.");
    const hash = await hashPassword(newPassword);
    updateUserPassword(user.id, hash);
    return json({ ok: true });
  }

  return null;
}

interface ProspectRow {
  id: string;
  user_id: string;
  company: string;
  contact_name: string;
  role: string;
  phone: string;
  email: string;
  website: string;
  sector: string;
  status: string;
  notes_enc: string;
  brief_enc: string;
  call_id: string | null;
  call_provider: string | null;
  call_status: string | null;
  created_at: string;
  updated_at: string;
}

const PROSPECT_STATUSES: ProspectStatus[] = [
  "new",
  "script_ready",
  "calling",
  "called",
  "follow_up",
  "meeting_booked",
  "not_interested",
];

function getProspectRow(userId: string, id: string): ProspectRow {
  const row = db
    .query("SELECT * FROM prospects WHERE id = ? AND user_id = ?")
    .get(id, userId) as ProspectRow | null;
  if (!row) throw new HttpError(404, "Prospect not found.");
  return row;
}

function rowToProspect(row: ProspectRow): Prospect {
  const fallbackBrief: CallBrief = {
    opener: "",
    whyNow: "",
    discoveryQuestions: [],
    valueHook: "",
    objectionHandling: [],
    close: "",
    voicemail: "",
    complianceLine: "",
    scriptText: "",
  };
  return {
    id: row.id,
    company: row.company,
    contactName: row.contact_name,
    role: row.role,
    phone: row.phone,
    email: row.email,
    website: row.website,
    sector: row.sector,
    status: (PROSPECT_STATUSES.includes(row.status as ProspectStatus) ? row.status : "new") as ProspectStatus,
    notes: decryptJson<string>(row.notes_enc, ""),
    brief: decryptJson<CallBrief>(row.brief_enc, fallbackBrief),
    callId: row.call_id,
    callProvider: row.call_provider,
    callStatus: row.call_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function validateProspectSeed(body: Record<string, unknown>): ProspectSeed {
  const clean = (v: unknown, max: number) =>
    typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
  const company = clean(body.company, 100);
  if (company.length < 2) throw new HttpError(400, "Enter the company name.");
  const contactName = clean(body.contactName, 80);
  const role = clean(body.role, 80);
  const rawPhone = clean(body.phone, 30).replace(/[\s\-().]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(rawPhone)) {
    throw new HttpError(400, "Enter the phone number with country code, for example +8801XXXXXXXXX.");
  }
  const rawEmail = clean(body.email, 254).toLowerCase();
  if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail)) {
    throw new HttpError(400, "Enter a valid email address or leave it blank.");
  }
  let website = "";
  if (clean(body.website, 300)) {
    try {
      website = normalizeWebsite(body.website);
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : "Website link is not valid.");
    }
  }
  return {
    company,
    contactName,
    role,
    phone: rawPhone,
    email: rawEmail,
    website,
    sector: clean(body.sector, 80) || "Other",
    notes: clean(body.notes, 600),
  };
}

async function handleBusinesses(
  req: Request,
  url: URL,
  path: string,
  user: SessionUser,
): Promise<Response | null> {
  const origin = appOrigin(url);

  if (path === "/api/businesses" && req.method === "GET") {
    const rows = listBusinessRows(user.id);
    const adminOwner = isAdminUser(user);
    return json({ businesses: rows.map((r) => makeSummary(r, adminOwner)) });
  }

  if (path === "/api/businesses" && req.method === "POST") {
    requireRate(`analyze:${user.id}`, 20, 10 * 60_000, "Too many analyses in a short time.");
    const body = await readJson(req);
    const input = validateBusinessInput(body);
    const snapshot = await scanWebsite(input.website);
    const competitorChecks = await collectCompetitorChecks(input.stakeholder.competitors || "");
    const report = await analyzeBusiness(input, snapshot, { competitorChecks });
    const metrics = computeMetrics(input);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const token = randomToken(24);
    db.query(
      `INSERT INTO businesses
        (id, user_id, name, sector, country, currency, website_enc, data_enc, snapshot_enc, analysis_enc,
         analysis_source, analysis_model, analysis_provider, analysis_at, share_token, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      user.id,
      input.businessName,
      input.sector,
      input.country,
      input.currency,
      input.website ? encryptText(input.website) : null,
      encryptJson(input),
      encryptJson(snapshot),
      encryptJson(report),
      report.source,
      report.model,
      report.provider,
      report.generatedAt,
      token,
      now,
      now,
    );
    const row = getOwnedBusiness(user, id);
    // New reviews are locked until payment is confirmed. The report is stored encrypted and ready.
    return json({ ...absoluteDetail(row, origin, isAdminUser(user)), advisorName: advisorName(user) }, 201);
  }

  const idMatch = path.match(/^\/api\/businesses\/([a-f0-9-]{36})(?:\/(analyze|send-report|chat|export|checkout|auto-renew|share-link\/revoke|share-link\/regenerate))?$/);
  if (!idMatch) return null;
  const id = idMatch[1];
  const action = idMatch[2];

  if (!action && req.method === "GET") {
    const row = getOwnedBusiness(user, id);
    return json({ ...absoluteDetail(row, origin, isAdminUser(user)), advisorName: advisorName(user) });
  }

  if (!action && req.method === "PUT") {
    requireRate(`analyze:${user.id}`, 20, 10 * 60_000, "Too many analyses in a short time.");
    const row = getOwnedBusiness(user, id);
    const body = await readJson(req);
    const input = validateBusinessInput(body);
    const oldDetail = decryptRow(row);
    const oldWebsite = oldDetail.input.website;
    const snapshot =
      oldDetail.websiteSnapshot && oldWebsite === input.website
        ? oldDetail.websiteSnapshot
        : await scanWebsite(input.website);
    const competitorChecks = await collectCompetitorChecks(input.stakeholder.competitors || "");
    const report = await analyzeBusiness(input, snapshot, { competitorChecks });
    const now = new Date().toISOString();
    db.query(
      `UPDATE businesses SET name = ?, sector = ?, country = ?, currency = ?, website_enc = ?, data_enc = ?,
        snapshot_enc = ?, analysis_enc = ?, analysis_source = ?, analysis_model = ?, analysis_provider = ?,
        analysis_at = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
    ).run(
      input.businessName,
      input.sector,
      input.country,
      input.currency,
      input.website ? encryptText(input.website) : null,
      encryptJson(input),
      encryptJson(snapshot),
      encryptJson(report),
      report.source,
      report.model,
      report.provider,
      report.generatedAt,
      now,
      id,
      user.id,
    );
    const updated = getOwnedBusiness(user, id);
    return json({ ...absoluteDetail(updated, origin, isAdminUser(user)), advisorName: advisorName(user) });
  }

  if (!action && req.method === "DELETE") {
    const row = getOwnedBusiness(user, id);
    const name = row.name;
    deleteBusinessRow(user.id, id);
    return json({ ok: true, deleted: name });
  }

  if (action === "checkout" && req.method === "POST") {
    requireRate(`checkout:${user.id}`, 20, 10 * 60_000, "Too many checkout attempts.");
    const row = getOwnedBusiness(user, id);
    const currentAccess = rowAccess(row);
    if (currentAccess.paid) return json({ alreadyPaid: true, access: currentAccess });
    const body = await readJson(req);
    const plan = typeof body.plan === "string" ? body.plan : "";
    const session = await createCheckout({
      businessId: id,
      plan,
      email: user.email,
      origin,
    });
    return json({ url: session.url, configured: true });
  }

  if (action === "analyze" && req.method === "POST") {
    requireRate(`analyze:${user.id}`, 20, 10 * 60_000, "Too many analyses in a short time.");
    const row = getOwnedBusiness(user, id);
    requirePaid(row, isAdminUser(user));
    const detail = decryptRow(row);
    const competitorChecks = await collectCompetitorChecks(detail.input.stakeholder.competitors || "");
    const report = await analyzeBusiness(detail.input, detail.websiteSnapshot, { competitorChecks });
    const now = new Date().toISOString();
    db.query(
      `UPDATE businesses SET analysis_enc = ?, analysis_source = ?, analysis_model = ?, analysis_provider = ?,
        analysis_at = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
    ).run(encryptJson(report), report.source, report.model, report.provider, report.generatedAt, now, id, user.id);
    const updated = getOwnedBusiness(user, id);
    return json({ ...absoluteDetail(updated, origin, isAdminUser(user)), advisorName: advisorName(user) });
  }

  if (action === "send-report" && req.method === "POST") {
    requireRate(`email:${user.id}`, 20, 10 * 60_000, "Too many email requests.");
    const row = getOwnedBusiness(user, id);
    requirePaid(row, isAdminUser(user));
    const detail = decryptRow(row);
    if (!detail.input.contactEmail) {
      throw new HttpError(400, "Add a report email address for this business first.");
    }
    const link = shareLink(origin, row);
    if (!link) throw new HttpError(400, "The client link is revoked. Create a new client link first.");
    const emailStatus = await sendReportEmail({
      row,
      userId: user.id,
      advisorName: advisorName(user),
      input: detail.input,
      metrics: detail.metrics,
      report: detail.report,
      shareUrl: link,
    });
    return json({ emailStatus, shareUrl: link, emailReady: getEmailMeta().emailReady });
  }

  if (action === "chat" && req.method === "GET") {
    requirePaid(getOwnedBusiness(user, id), isAdminUser(user));
    const rows = db
      .query("SELECT * FROM messages WHERE business_id = ? AND user_id = ? ORDER BY created_at ASC LIMIT 60")
      .all(id, user.id) as { id: string; role: "user" | "assistant"; content_enc: string; created_at: string }[];
    const messages: ChatMessage[] = rows.map((r) => ({
      id: r.id,
      role: r.role,
      content: decryptJson<string>(r.content_enc, ""),
      createdAt: r.created_at,
    }));
    return json({ messages });
  }

  if (action === "chat" && req.method === "POST") {
    requireRate(`chat:${user.id}`, 40, 60_000, "Too many questions in a short time.");
    const row = getOwnedBusiness(user, id);
    requirePaid(row, isAdminUser(user));
    const body = await readJson(req);
    const question = typeof body.question === "string" ? body.question.trim().slice(0, 1200) : "";
    if (question.length < 2) throw new HttpError(400, "Ask a question first.");
    const detail = decryptRow(row);
    const historyRows = db
      .query("SELECT role, content_enc FROM messages WHERE business_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 10")
      .all(id, user.id) as { role: "user" | "assistant"; content_enc: string }[];
    const history = historyRows
      .reverse()
      .map((r) => ({ role: r.role, content: decryptJson<string>(r.content_enc, "") }))
      .filter((r) => r.content);
    const answer = await askAnalyst(question, detail.input, detail.metrics, detail.report, history);
    const now = new Date().toISOString();
    const userMsgId = crypto.randomUUID();
    const assistantMsgId = crypto.randomUUID();
    db.query("INSERT INTO messages (id, business_id, user_id, role, content_enc, created_at) VALUES (?, ?, ?, 'user', ?, ?)").run(
      userMsgId,
      id,
      user.id,
      encryptJson(question),
      now,
    );
    db.query(
      "INSERT INTO messages (id, business_id, user_id, role, content_enc, created_at) VALUES (?, ?, ?, 'assistant', ?, ?)",
    ).run(assistantMsgId, id, user.id, encryptJson(answer.content), new Date().toISOString());
    return json({
      answer: { id: assistantMsgId, role: "assistant", content: answer.content, createdAt: new Date().toISOString() },
      question: { id: userMsgId, role: "user", content: question, createdAt: now },
      source: answer.source,
    });
  }

  if (action === "auto-renew" && req.method === "POST") {
    requireRate(`auto-renew:${user.id}`, 30, 10 * 60_000, "Too many changes in a short time.");
    const row = getOwnedBusiness(user, id);
    const access = rowAccess(row);
    requirePaid(row, isAdminUser(user));
    if (access.tier !== "retainer") {
      throw new HttpError(400, "Auto-renew is only for the monthly Boardroom Partner plan.");
    }
    const body = await readJson(req);
    const enabled = body.enabled === true;
    // A real Stripe subscription must be cancelled or resumed at Stripe, not only in our database.
    if (row.stripe_subscription_id) {
      const result = await updateStripeSubscriptionAutoRenew(row.stripe_subscription_id, enabled);
      if (!result.ok) throw new HttpError(502, result.message);
    }
    const now = new Date().toISOString();
    db.query("UPDATE businesses SET auto_renew = ?, updated_at = ? WHERE id = ? AND user_id = ?").run(
      enabled ? 1 : 0,
      now,
      id,
      user.id,
    );
    const updated = getOwnedBusiness(user, id);
    return json({ ok: true, access: rowAccess(updated) });
  }

  if (action === "share-link/revoke" && req.method === "POST") {
    requireRate(`share:${user.id}`, 30, 10 * 60_000, "Too many link changes.");
    getOwnedBusiness(user, id);
    setBusinessShareToken(user.id, id, null);
    return json({ ok: true, shareUrl: null });
  }

  if (action === "share-link/regenerate" && req.method === "POST") {
    requireRate(`share:${user.id}`, 30, 10 * 60_000, "Too many link changes.");
    getOwnedBusiness(user, id);
    setBusinessShareToken(user.id, id, randomToken(24));
    const updated = getOwnedBusiness(user, id);
    return json({ ok: true, shareUrl: shareLink(origin, updated) });
  }

  if (action === "export" && req.method === "GET") {
    const row = getOwnedBusiness(user, id);
    requirePaid(row, isAdminUser(user));
    const detail = decryptRow(row);
    const bytes = await buildPowerBiPack(detail.input, detail.metrics, detail.report);
    const slug = detail.input.businessName.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "business";
    return new Response(bytes as unknown as BodyInit, {
      status: 200,
      headers: {
        ...SECURITY_HEADERS,
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="busyness-${slug}-powerbi-pack.zip"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return null;
}

function advisorBusinessContext(userId: string): string {
  const row = listBusinessRows(userId).find((r) => rowAccess(r).paid);
  if (!row) return "";
  const detail = decryptRow(row);
  const m = detail.metrics;
  const lossCount = m.products.filter((p) => p.netProfit < -0.005).length;
  return `${detail.input.businessName} (${detail.input.sector}): revenue ${formatMoney(m.totalRevenue, m.currency)}, net profit ${formatMoney(m.netProfit, m.currency)}, gross margin ${formatPct(m.grossMarginPct)}, ${lossCount} loss-making offer${lossCount === 1 ? "" : "s"}, health score ${m.healthScore}/100.`;
}

async function handleOutreach(
  req: Request,
  path: string,
  user: SessionUser,
): Promise<Response | null> {
  const meta = getOutboundMeta();
  const businessContext = advisorBusinessContext(user.id);
  if (!listBusinessRows(user.id).some((r) => rowAccess(r).paid)) {
    throw new HttpError(402, "Outbound Desk is part of the paid plan. Unlock a plan to use it.");
  }

  if (path === "/api/outreach/prospects" && req.method === "GET") {
    const rows = db
      .query("SELECT * FROM prospects WHERE user_id = ? ORDER BY updated_at DESC")
      .all(user.id) as ProspectRow[];
    const payload: OutreachPayload = {
      prospects: rows.map(rowToProspect),
      outboundReady: meta.outboundReady,
      outboundProvider: meta.outboundProvider,
    };
    return json(payload);
  }

  if (path === "/api/outreach/prospects" && req.method === "POST") {
    requireRate(`outreach:${user.id}`, 40, 10 * 60_000, "Too many prospects added in a short time.");
    const body = await readJson(req);
    const seed = validateProspectSeed(body);
    const brief = await generateCallBrief(seed, advisorName(user), businessContext);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.query(
      `INSERT INTO prospects
       (id, user_id, company, contact_name, role, phone, email, website, sector, status, notes_enc, brief_enc,
        call_id, call_provider, call_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'script_ready', ?, ?, NULL, NULL, NULL, ?, ?)`,
    ).run(
      id,
      user.id,
      seed.company,
      seed.contactName,
      seed.role,
      seed.phone,
      seed.email,
      seed.website,
      seed.sector,
      encryptJson(seed.notes),
      encryptJson(brief),
      now,
      now,
    );
    const row = getProspectRow(user.id, id);
    return json({ prospect: rowToProspect(row), outboundReady: meta.outboundReady }, 201);
  }

  const match = path.match(/^\/api\/outreach\/prospects\/([a-f0-9-]{36})(?:\/(script|call|sync))?$/);
  if (!match) return null;
  const id = match[1];
  const action = match[2];

  if (!action && req.method === "PATCH") {
    const row = getProspectRow(user.id, id);
    const body = await readJson(req);
    const now = new Date().toISOString();
    let status = row.status;
    let notesEnc = row.notes_enc;
    if (typeof body.status === "string") {
      if (!PROSPECT_STATUSES.includes(body.status as ProspectStatus)) {
        throw new HttpError(400, "Choose a valid prospect status.");
      }
      status = body.status;
    }
    if (typeof body.notes === "string") {
      notesEnc = encryptJson(body.notes.trim().slice(0, 600));
    }
    db.query("UPDATE prospects SET status = ?, notes_enc = ?, updated_at = ? WHERE id = ? AND user_id = ?").run(
      status,
      notesEnc,
      now,
      id,
      user.id,
    );
    return json({ prospect: rowToProspect(getProspectRow(user.id, id)) });
  }

  if (!action && req.method === "DELETE") {
    getProspectRow(user.id, id);
    db.query("DELETE FROM prospects WHERE id = ? AND user_id = ?").run(id, user.id);
    return json({ ok: true });
  }

  if (action === "script" && req.method === "POST") {
    requireRate(`outreach-script:${user.id}`, 30, 10 * 60_000, "Too many script requests.");
    const row = getProspectRow(user.id, id);
    const prospect = rowToProspect(row);
    const seed: ProspectSeed = {
      company: prospect.company,
      contactName: prospect.contactName,
      role: prospect.role,
      phone: prospect.phone,
      email: prospect.email,
      website: prospect.website,
      sector: prospect.sector,
      notes: prospect.notes,
    };
    const brief = await generateCallBrief(seed, advisorName(user), advisorBusinessContext(user.id));
    db.query("UPDATE prospects SET brief_enc = ?, updated_at = ? WHERE id = ? AND user_id = ?").run(
      encryptJson(brief),
      new Date().toISOString(),
      id,
      user.id,
    );
    return json({ prospect: rowToProspect(getProspectRow(user.id, id)) });
  }

  if (action === "call" && req.method === "POST") {
    requireRate(`outreach-call:${user.id}`, 12, 10 * 60_000, "Too many call requests.");
    const body = await readJson(req);
    if (body.confirmed !== true) {
      throw new HttpError(400, "Confirm that this is a lawful business contact and that you approve this single call.");
    }
    if (!meta.outboundReady) {
      throw new HttpError(
        503,
        "Outbound calling is not connected. Add BLAND_API_KEY to .env.local to place real calls. The script is ready to use.",
      );
    }
    const row = getProspectRow(user.id, id);
    const prospect = rowToProspect(row);
    const seed: ProspectSeed = {
      company: prospect.company,
      contactName: prospect.contactName,
      role: prospect.role,
      phone: prospect.phone,
      email: prospect.email,
      website: prospect.website,
      sector: prospect.sector,
      notes: prospect.notes,
    };
    const call = await placeOutboundCall(seed, prospect.brief, advisorName(user), advisorBusinessContext(user.id));
    if (!call.ok || !call.callId) throw new HttpError(502, call.message);
    const now = new Date().toISOString();
    db.query(
      "UPDATE prospects SET call_id = ?, call_provider = 'bland', call_status = 'queued', status = 'calling', updated_at = ? WHERE id = ? AND user_id = ?",
    ).run(call.callId, now, id, user.id);
    return json({ prospect: rowToProspect(getProspectRow(user.id, id)), message: call.message });
  }

  if (action === "sync" && req.method === "POST") {
    const row = getProspectRow(user.id, id);
    if (!row.call_id || row.call_provider !== "bland") {
      throw new HttpError(400, "This prospect has no call to sync yet.");
    }
    const result = await syncOutboundCall(row.call_id);
    if (!result.ok) throw new HttpError(502, result.message);
    const providerStatus = result.status || "unknown";
    let status = row.status;
    if (["completed", "ended", "done"].includes(providerStatus) && ["calling", "script_ready", "new"].includes(row.status)) {
      status = "called";
    }
    db.query("UPDATE prospects SET call_status = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?").run(
      providerStatus,
      status,
      new Date().toISOString(),
      id,
      user.id,
    );
    return json({ prospect: rowToProspect(getProspectRow(user.id, id)), message: result.message });
  }

  return null;
}

async function handleAgentMailWebhookRoute(req: Request): Promise<Response> {
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > 1_000_000) throw new HttpError(413, "Request is too large.");
  const raw = await req.text();
  if (raw.length > 1_000_000) throw new HttpError(413, "Request is too large.");
  const result = await handleAgentMailWebhook(raw, req.headers);
  if (result.status !== 200) {
    logAudit("agentmail.webhook_rejected", { actor: "agentmail", detail: { reason: String(result.body.error || "rejected") } });
  } else if (result.body.replied) {
    logAudit("agentmail.reply_received", {
      actor: "agentmail",
      detail: { inboxId: result.body.inboxId, messageId: result.body.messageId },
    });
  }
  return json(result.body, result.status);
}

async function handleStripeWebhook(req: Request, url: URL): Promise<Response> {
  const raw = await req.text();
  if (!verifyStripeWebhook(raw, req.headers.get("stripe-signature"))) {
    logAudit("payment.webhook_rejected", { actor: "stripe", detail: { reason: "bad_signature" } });
    return fail("Invalid webhook signature.", 400);
  }
  let event: any;
  try {
    event = JSON.parse(raw);
  } catch {
    logAudit("payment.webhook_rejected", { actor: "stripe", detail: { reason: "bad_payload" } });
    return fail("Invalid webhook payload.", 400);
  }
  if (event?.type === "checkout.session.completed") {
    const session = event.data?.object ?? {};
    const businessId = typeof session.metadata?.business_id === "string" ? session.metadata.business_id : session.client_reference_id;
    const plan = session.metadata?.plan || (session.mode === "subscription" ? "retainer" : "diagnostic");
    const isSubscription = session.mode === "subscription" || plan === "retainer";
    // Only unlock when Stripe confirms the money arrived. Delayed or unpaid methods must wait.
    const paymentStatus = typeof session.payment_status === "string" ? session.payment_status : "";
    const paymentConfirmed = paymentStatus === "paid" || paymentStatus === "no_payment_required";
    if (paymentConfirmed && typeof businessId === "string" && /^[a-f0-9-]{36}$/.test(businessId)) {
      if (isSubscription) {
        setBusinessStripeIds(
          businessId,
          typeof session.subscription === "string" ? session.subscription : null,
          typeof session.customer === "string" ? session.customer : null,
        );
      }
      // For subscriptions, invoice.paid sets the billing period. Do not add a second cycle here.
      const marked = markBusinessPaid(businessId, plan, String(session.id || "stripe-session"), {
        extendActive: !isSubscription,
        autoRenew: isSubscription,
      });
      if (marked) {
        const row = getAnyBusinessRow(businessId) as BusinessRow | null;
        if (row) await sendUnlockedReportEmail(row, appOrigin(url));
      }
    } else if (typeof businessId === "string" && /^[a-f0-9-]{36}$/.test(businessId)) {
      logAudit("payment.checkout_unpaid", {
        actor: "stripe",
        businessId,
        detail: { plan, ref: String(session.id || "").slice(0, 120), paymentStatus: paymentStatus || "missing" },
      });
    }
  }
  // Monthly subscription renewal: set access to the paid billing period end (never stacked).
  if (event?.type === "invoice.paid") {
    const invoice = event.data?.object ?? {};
    const businessId =
      invoice.subscription_details?.metadata?.business_id ||
      invoice.metadata?.business_id ||
      invoice.lines?.data?.[0]?.metadata?.business_id ||
      invoice.parent?.subscription_details?.metadata?.business_id;
    if (typeof businessId === "string" && /^[a-f0-9-]{36}$/.test(businessId)) {
      setBusinessStripeIds(
        businessId,
        typeof invoice.parent?.subscription_details?.subscription === "string"
          ? invoice.parent.subscription_details.subscription
          : typeof invoice.subscription === "string"
            ? invoice.subscription
            : null,
        typeof invoice.customer === "string" ? invoice.customer : null,
      );
      const lineEnd = invoice.lines?.data?.[0]?.period?.end ?? invoice.lines?.data?.[0]?.period_end ?? invoice.period_end;
      const periodMs = typeof lineEnd === "number" && Number.isFinite(lineEnd) ? lineEnd * 1000 : NaN;
      const periodEnd = Number.isFinite(periodMs) && periodMs > Date.now() ? new Date(periodMs).toISOString() : null;
      markBusinessPaid(businessId, "retainer", String(invoice.id || "stripe-invoice"), { periodEnd });
    }
  }
  // Monthly subscription cancelled: stop auto-renew but keep paid time already earned.
  if (event?.type === "customer.subscription.deleted") {
    const subscription = event.data?.object ?? {};
    const businessId = subscription.metadata?.business_id;
    if (typeof businessId === "string" && /^[a-f0-9-]{36}$/.test(businessId)) {
      db.query("UPDATE businesses SET auto_renew = 0, updated_at = ? WHERE id = ?").run(
        new Date().toISOString(),
        businessId,
      );
      logAudit("payment.subscription_cancelled", {
        actor: "stripe",
        businessId,
        detail: { subscriptionId: typeof subscription.id === "string" ? subscription.id.slice(0, 120) : "" },
      });
    }
  }
  return json({ received: true });
}

async function handleAdminUnlock(req: Request, url: URL): Promise<Response> {
  requireRate(`admin-unlock:${clientIp(req)}`, 20, 10 * 60_000, "Too many unlock attempts.");
  const denied = adminDenied(req);
  if (denied) return denied;
  const body = await readJson(req);
  const businessId = typeof body.businessId === "string" ? body.businessId : "";
  const plan = typeof body.plan === "string" ? body.plan : "diagnostic";
  if (!/^[a-f0-9-]{36}$/.test(businessId)) return fail("Enter a valid business id.", 400);
  if (!isValidPlan(plan)) return fail("Choose a valid plan.", 400);
  const ok = markBusinessPaid(businessId, plan, typeof body.reference === "string" ? body.reference : `manual-${Date.now()}`);
  if (!ok) return fail("Business not found.", 404);
  const row = getAnyBusinessRow(businessId) as BusinessRow;
  logAudit("admin.unlock", {
    actor: "admin",
    businessId,
    detail: {
      plan,
      reference: typeof body.reference === "string" ? body.reference.slice(0, 120) : "",
      accessTier: rowAccess(row).tier,
    },
  });
  await sendUnlockedReportEmail(row, appOrigin(url));
  return json({ ok: true, access: rowAccess(row) });
}

async function handleAdminGrantAccess(req: Request, url: URL): Promise<Response> {
  requireRate(`admin-grant:${clientIp(req)}`, 20, 10 * 60_000, "Too many grant attempts.");
  const denied = adminDenied(req);
  if (denied) return denied;
  const body = await readJson(req);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const businessId = typeof body.businessId === "string" ? body.businessId : "";
  const plan = typeof body.plan === "string" ? body.plan : "diagnostic";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("Enter a valid email.", 400);
  if (!/^[a-f0-9-]{36}$/.test(businessId)) return fail("Enter a valid business id.", 400);
  if (!isValidPlan(plan)) return fail("Choose a valid plan.", 400);
  const user = findUserByEmail(email);
  if (!user) return fail("User not found.", 404);
  const row = getAnyBusinessRow(businessId) as BusinessRow | null;
  if (!row) return fail("Business not found.", 404);
  if (row.user_id !== user.id) return fail("This business belongs to another account. Use the owner's email.", 400);
  const code6 = randomOtp();
  const meta = getEmailMeta();
  if (meta.emailReady) {
    const sent = await sendAccessOtpEmail(email, code6).catch(() => null);
    if (!sent || sent.status !== "sent") {
      console.error(`[Busyness] Access code email failed for ${email}: ${sent?.message ?? "no response"}`);
      return fail("The access code email could not be sent. Check the email settings and try again.", 502);
    }
  } else if (isProduction()) {
    return fail("Email is not configured, so the access code was not sent. Add RESEND_API_KEY and EMAIL_FROM.", 503);
  } else {
    console.log(`[Busyness] Access code for ${email}: ${code6}`);
  }
  createAccessOtp(email, businessId, plan, otpDigest(code6), 10 * 60_000);
  logAudit("admin.access_otp_issued", {
    actor: "admin",
    businessId,
    detail: { email, plan, emailSent: meta.emailReady },
  });
  return json({ ok: true, emailSent: meta.emailReady });
}

async function handleVerifyAccessOtp(req: Request, url: URL): Promise<Response> {
  requireRate(`verify-access-ip:${clientIp(req)}`, 20, 10 * 60_000, "Too many attempts.");
  const user = currentUser(req);
  if (!user) return fail("Sign in to the account that received the code, then enter the code.", 401);
  requireRate(`verify-access-user:${user.id}`, 10, 10 * 60_000, "Too many attempts.");
  const body = await readJson(req);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const otp = typeof body.code === "string" ? body.code.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("Enter a valid email.", 400);
  if (email !== user.email.toLowerCase()) {
    return fail("Use the email of the signed-in account that received the code.", 403);
  }
  if (!/^\d{6}$/.test(otp)) return fail("Enter the 6-digit code.", 400);
  const record = findValidAccessOtp(email, otpDigest(otp));
  if (!record) return fail("Invalid or expired code.", 400);
  if (!isValidPlan(record.plan)) return fail("Invalid or expired code.", 400);
  const row = getAnyBusinessRow(record.businessId) as BusinessRow | null;
  if (!row || row.user_id !== user.id) return fail("Invalid or expired code.", 400);
  const existing = accessFromRow(row);
  const days = record.plan === "retainer" ? 30 : 7;
  let base = Date.now();
  if (record.plan === "retainer" && existing.paid && existing.tier === "retainer" && row.access_expires_at) {
    const old = Date.parse(row.access_expires_at);
    if (Number.isFinite(old) && old > base) base = old;
  }
  const expires = new Date(base + days * 24 * 60 * 60 * 1000).toISOString();
  const saved = db.transaction(() => {
    if (!markAccessOtpUsed(record.id)) return false;
    return setBusinessAccessExpiry(record.businessId, record.plan, expires, `otp-${record.id}`);
  })();
  if (!saved) return fail("Invalid or expired code.", 400);
  logAudit("payment.access_otp_verified", {
    actor: user.email,
    businessId: record.businessId,
    detail: { plan: record.plan, expiresAt: expires },
  });
  const unlockedRow = getAnyBusinessRow(record.businessId) as BusinessRow | null;
  if (unlockedRow) await sendUnlockedReportEmail(unlockedRow, appOrigin(url));
  return json({ ok: true, businessId: record.businessId, plan: record.plan, expiresAt: expires });
}

async function handleHandover(req: Request, url: URL): Promise<Response> {
  requireRate(`handover:${clientIp(req)}`, 20, 10 * 60_000, "Too many handover attempts.");
  const body = await readJson(req);
  const token = typeof body.token === "string" ? body.token : "";
  if (!validateHandoverToken(token)) {
    logAudit("admin.handover_denied", { actor: "handover", detail: {} });
    return fail("Not allowed.", 403);
  }
  const businessId = typeof body.businessId === "string" ? body.businessId : "";
  if (!/^[a-f0-9-]{36}$/.test(businessId)) return fail("Enter a valid business id.", 400);
  const row = getAnyBusinessRow(businessId) as BusinessRow | null;
  if (!row) return fail("Business not found.", 404);
  const tier = rowAccess(row).tier;
  logAudit("admin.handover", { actor: "handover", businessId, detail: { tier } });
  return json({
    ok: true,
    businessId,
    tier,
    productVersion: process.env.PRODUCT_VERSION || "1.0",
    handoverLicense: process.env.PRODUCT_HANDOVER_LICENSE || "Busyness source license",
  });
}

async function handleRequest(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname;

  if (req.method !== "GET" && req.method !== "HEAD" && path.startsWith("/api/")) {
    const origin = req.headers.get("origin");
    if (origin) {
      let originHost = "";
      try {
        originHost = new URL(origin).host;
      } catch {
        originHost = "";
      }
      const allowedHosts = new Set<string>([url.host]);
      try {
        if (process.env.APP_URL) allowedHosts.add(new URL(process.env.APP_URL).host);
      } catch {
        // Ignore a malformed APP_URL here; it is validated where links are built.
      }
      if (!originHost || !allowedHosts.has(originHost)) return fail("Cross-origin request blocked.", 403);
    }
  }

  if (path === "/api/health" && req.method === "GET") {
    return json({ ok: true, app: "Busyness", time: new Date().toISOString() });
  }
  if (path === "/api/ready" && req.method === "GET") {
    try {
      db.prepare("SELECT 1").get();
      return json({ ok: true, app: "Busyness", db: true, time: new Date().toISOString() });
    } catch (err) {
      return json({ ok: false, app: "Busyness", db: false, error: err instanceof Error ? err.message : String(err) }, 503);
    }
  }

  if (path === "/api/meta" && req.method === "GET") {
    const payload: MetaResponse = {
      ...getAiMeta(),
      ...getOutboundMeta(),
      ...getEmailMeta(),
      ...getBillingMeta(),
      ...getGoogleSheetMeta(),
    };
    return json(payload);
  }

  if (path === "/api/webhooks/stripe" && req.method === "POST") {
    return handleStripeWebhook(req, url);
  }

  if (path === "/api/webhooks/agentmail" && req.method === "POST") {
    return handleAgentMailWebhookRoute(req);
  }

  if (path === "/api/admin/unlock" && req.method === "POST") {
    return handleAdminUnlock(req, url);
  }

  if (path === "/api/admin/grant-access" && req.method === "POST") {
    return handleAdminGrantAccess(req, url);
  }

  if (path === "/api/access/verify-otp" && req.method === "POST") {
    return handleVerifyAccessOtp(req, url);
  }

  if (path === "/api/admin/handover" && req.method === "POST") {
    return handleHandover(req, url);
  }

  if (path === "/api/admin/audit-log" && req.method === "GET") {
    requireRate(`admin-audit:${clientIp(req)}`, 30, 10 * 60_000, "Too many audit log requests.");
    const denied = adminDenied(req);
    if (denied) return denied;
    const requested = Number(url.searchParams.get("limit") || 100);
    const limit = Number.isInteger(requested) ? Math.min(500, Math.max(1, requested)) : 100;
    const entries = listAuditLog(limit).map((entry) => {
      let detail: unknown = null;
      if (entry.detail) {
        try {
          detail = JSON.parse(entry.detail);
        } catch {
          detail = entry.detail;
        }
      }
      return {
        id: entry.id,
        event: entry.event,
        actor: entry.actor,
        businessId: entry.business_id,
        detail,
        createdAt: entry.created_at,
      };
    });
    return json({ entries });
  }

  // Mahir-only admin panel: full client list + membership grant.
  if (path === "/api/admin/clients" && req.method === "GET") {
    const user = currentUser(req);
    if (!user || !isAdminUser(user)) return fail("Not allowed.", 403);
    const rows = listAllBusinessRows();
    const clients = rows.map((row) => {
      const owner = findUserById(row.user_id);
      const access = accessFromRow(row);
      return {
        id: row.id,
        name: row.name,
        sector: row.sector,
        country: row.country,
        currency: row.currency,
        ownerName: owner?.name || "",
        ownerEmail: owner?.email || "",
        ownerId: row.user_id,
        accessTier: access.tier,
        paid: access.paid,
        planName: access.planName,
        paidAt: access.paidAt,
        expiresAt: access.expiresAt,
        autoRenew: access.autoRenew,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });
    return json({ clients });
  }

  if (path === "/api/admin/insights" && req.method === "GET") {
    const user = currentUser(req);
    if (!user || !isAdminUser(user)) return fail("Not allowed.", 403);
    const rows = listAllBusinessRows();
    const clients = rows.map((row) => {
      const owner = findUserById(row.user_id);
      const access = accessFromRow(row);
      return {
        id: row.id,
        name: row.name,
        sector: row.sector,
        country: row.country,
        currency: row.currency,
        ownerName: owner?.name || "",
        ownerEmail: owner?.email || "",
        ownerId: row.user_id,
        accessTier: access.tier,
        paid: access.paid,
        planName: access.planName,
        paidAt: access.paidAt,
        expiresAt: access.expiresAt,
        autoRenew: access.autoRenew,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });
    const insights = computeAdminInsights(clients);
    return json({ insights });
  }

  if (path === "/api/admin/send-expiry-alerts" && req.method === "POST") {
    const user = currentUser(req);
    if (!user || !isAdminUser(user)) return fail("Not allowed.", 403);
    const rows = listAllBusinessRows();
    const results: { business: string; email: string; status: string }[] = [];
    for (const row of rows) {
      const owner = findUserById(row.user_id);
      const access = accessFromRow(row);
      if (!access.paid || !access.expiresAt || !owner?.email) continue;
      const daysLeft = Math.ceil((new Date(access.expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
      if (daysLeft > 7 || daysLeft < -1) continue;
      const mail = buildMembershipExpiryEmail({
        businessName: row.name,
        ownerName: owner.name,
        planName: access.planName,
        expiresAt: access.expiresAt,
        daysLeft,
      });
      const result = await sendEmail({
        to: owner.email,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      });
      results.push({ business: row.name, email: owner.email, status: result.status });
    }
    return json({ results, sent: results.length });
  }

  if (path === "/api/admin/grant-membership" && req.method === "POST") {
    const user = currentUser(req);
    if (!user || !isAdminUser(user)) return fail("Not allowed.", 403);
    requireRate(`admin-grant-membership:${user.id}`, 30, 10 * 60_000, "Too many grant attempts.");
    const body = await readJson(req);
    const businessId = typeof body.businessId === "string" ? body.businessId : "";
    const plan = typeof body.plan === "string" ? body.plan : "diagnostic";
    const durationDays = typeof body.durationDays === "number" ? body.durationDays : plan === "retainer" ? 30 : 7;
    if (!/^[a-f0-9-]{36}$/.test(businessId)) return fail("Enter a valid business id.", 400);
    if (plan !== "diagnostic" && plan !== "retainer") return fail("Choose a valid plan.", 400);
    if (!Number.isFinite(durationDays) || durationDays < 1 || durationDays > 365) return fail("Duration must be 1 to 365 days.", 400);
    const row = getBusinessRowById(businessId);
    if (!row) return fail("Business not found.", 404);
    const ok = adminGrantMembership(businessId, plan, durationDays);
    if (!ok) return fail("Could not grant membership.", 500);
    const updated = getBusinessRowById(businessId) as BusinessRow;
    logAudit("admin.membership_granted", {
      actor: user.email,
      businessId,
      detail: { plan, durationDays, ownerEmail: findUserById(row.user_id)?.email, expiresAt: updated.access_expires_at },
    });
    const access = accessFromRow(updated);
    return json({ ok: true, businessId, plan, durationDays, access });
  }

  if (path === "/api/admin/revoke-access" && req.method === "POST") {
    const user = currentUser(req);
    if (!user || !isAdminUser(user)) return fail("Not allowed.", 403);
    requireRate(`admin-revoke-access:${user.id}`, 30, 10 * 60_000, "Too many revoke attempts.");
    const body = await readJson(req);
    const businessId = typeof body.businessId === "string" ? body.businessId : "";
    if (!/^[a-f0-9-]{36}$/.test(businessId)) return fail("Enter a valid business id.", 400);
    const row = getBusinessRowById(businessId);
    if (!row) return fail("Business not found.", 404);
    const ok = adminRevokeAccess(businessId);
    if (!ok) return fail("Could not revoke access.", 500);
    logAudit("admin.access_revoked", {
      actor: user.email,
      businessId,
      detail: { ownerEmail: findUserById(row.user_id)?.email },
    });
    const updated = getBusinessRowById(businessId) as BusinessRow;
    const access = accessFromRow(updated);
    return json({ ok: true, businessId, access });
  }

  // Admin: per-client notes.
  const adminNotesMatch = path.match(/^\/api\/admin\/clients\/([a-f0-9-]{36})\/notes(?:\/([a-f0-9-]{36}))?$/);
  if (adminNotesMatch && (req.method === "GET" || req.method === "POST" || req.method === "DELETE")) {
    const user = currentUser(req);
    if (!user || !isAdminUser(user)) return fail("Not allowed.", 403);
    const businessId = adminNotesMatch[1];
    const noteId = adminNotesMatch[2];
    if (req.method === "GET") {
      const rows = listAdminClientNotes(businessId);
      const notes = rows.map((r) => ({
        id: r.id,
        businessId: r.business_id,
        note: r.note,
        createdBy: r.created_by,
        createdAt: r.created_at,
      }));
      return json({ notes });
    }
    if (req.method === "POST") {
      const body = await readJson(req);
      const note = typeof body.note === "string" ? body.note.trim() : "";
      if (note.length < 1) return fail("Enter a note.", 400);
      const id = createAdminClientNote(businessId, note, user.email);
      return json({ ok: true, id });
    }
    if (req.method === "DELETE" && noteId) {
      const ok = deleteAdminClientNote(noteId);
      return json({ ok });
    }
  }

  // Admin: send analysis report to a client.
  if (path === "/api/admin/send-report" && req.method === "POST") {
    const user = currentUser(req);
    if (!user || !isAdminUser(user)) return fail("Not allowed.", 403);
    const body = await readJson(req);
    const businessId = typeof body.businessId === "string" ? body.businessId : "";
    if (!/^[a-f0-9-]{36}$/.test(businessId)) return fail("Enter a valid business id.", 400);
    const row = getBusinessRowById(businessId);
    if (!row) return fail("Business not found.", 404);
    const owner = findUserById(row.user_id);
    if (!owner?.email) return fail("Owner email not found.", 404);
    // Ensure a share link exists.
    let shareToken = row.share_token;
    if (!shareToken) {
      shareToken = randomToken(24);
      setBusinessShareToken(row.user_id, businessId, shareToken);
      row.share_token = shareToken;
    }
    const detail = decryptRow(row);
    const link = shareLink(appOrigin(url), { ...row, share_token: shareToken });
    if (!link) return fail("Could not create client link.", 500);
    const emailStatus = await sendReportEmail({
      row,
      userId: row.user_id,
      advisorName: user.name || "Your growth partner",
      input: detail.input,
      metrics: detail.metrics,
      report: detail.report,
      shareUrl: link,
    });
    logAudit("admin.send_report", { actor: user.email, businessId, detail: { to: owner.email, status: emailStatus.status } });
    return json({ emailStatus, shareUrl: link });
  }

  if (path === "/api/admin/me" && req.method === "GET") {
    const user = currentUser(req);
    return json({ isAdmin: isAdminUser(user) });
  }

  if (path === "/api/admin/email" && req.method === "GET") {
    return json({ email: ADMIN_EMAIL });
  }

  if (path.startsWith("/api/auth/")) {
    const response = await handleAuth(req, url, path);
    if (response) return response;
  }

  if (path.startsWith("/api/public/report/") && req.method === "GET") {
    requireRate(`public-report:${clientIp(req)}`, 90, 60_000, "Too many report views.");
    const token = path.slice("/api/public/report/".length);
    if (!/^[A-Za-z0-9_-]{16,80}$/.test(token)) return fail("Report link is not valid.", 404);
    const row = getBusinessRowByShareToken(token);
    if (!row || !rowAccess(row).paid) return fail("This report link is invalid, expired, or has been replaced.", 404);
    const owner = findUserById(row.user_id);
    const detail = decryptRow(row);
    const shared: SharedReport = {
      business: {
        id: row.id,
        name: row.name,
        sector: detail.input.sector,
        country: detail.input.country,
        currencyCode: detail.input.currency,
        website: detail.input.website,
        description: detail.input.description,
        updatedAt: row.updated_at,
      },
      metrics: detail.metrics,
      report: detail.report,
      advisorName: owner?.name || "Your growth partner",
      meetingLink: detail.input.meetingLink || "",
    };
    return json(shared);
  }

  if (path.startsWith("/api/")) {
    const user = currentUser(req);
    if (!user) return fail("Please sign in to continue.", 401);

    if (path === "/api/account/delete" && req.method === "POST") {
      return handleAccountDelete(req, url, user);
    }

    if (path === "/api/integrations/google-sheet/sync" && req.method === "POST") {
      requireRate(`sheet-sync:${user.id}`, 10, 10 * 60_000, "Too many Google Sheet syncs.");
      return handleGoogleSheetSync(user);
    }

    const businessResponse = await handleBusinesses(req, url, path, user);
    if (businessResponse) return businessResponse;

    const outreachResponse = await handleOutreach(req, path, user);
    if (outreachResponse) return outreachResponse;

    return fail("API route not found.", 404);
  }

  if (req.method !== "GET" && req.method !== "HEAD") return fail("Method not allowed.", 405);

  const staticResponse = await serveFile(path === "/" ? "index.html" : path.slice(1));
  if (staticResponse) return staticResponse;

  // SPA fallback for public share links and client-side views.
  if (!path.includes(".")) {
    const index = await serveFile("index.html");
    if (index) return index;
  }
  return new Response("Not found", {
    status: 404,
    headers: { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" },
  });
}

const HOST = process.env.HOST || "127.0.0.1";
const server = Bun.serve({
  port: PORT,
  hostname: HOST,
  idleTimeout: 120,
  maxRequestBodySize: 1_500_000,
  async fetch(req, server) {
    try {
      const address = server.requestIP(req)?.address;
      if (address) setRequestIp(req, address);
    } catch {
      // Socket address is optional. Account-based limits still apply.
    }
    limiter.prune();
    try {
      return await handleRequest(req);
    } catch (error) {
      if (error instanceof ValidationError || error instanceof HttpError || error instanceof BillingError) {
        return fail(error.message, error.status);
      }
      console.error("[Busyness] Unhandled error:", error);
      return fail("Something went wrong on the server. Please try again.", 500);
    }
  },
  error(error) {
    console.error("[Busyness] Server error:", error);
    return json({ error: "Something went wrong on the server. Please try again." }, 500);
  },
});

const meta = getAiMeta();
const email = getEmailMeta();
const outbound = getOutboundMeta();
const adminConfigured = Boolean((process.env.ADMIN_UNLOCK_CODE || "").trim());
if (isProduction() && !adminConfigured) {
  throw new Error("ADMIN_UNLOCK_CODE must be set in production.");
}
if (!adminConfigured && devAdminFallbackAllowed()) {
  console.warn("  Admin: no ADMIN_UNLOCK_CODE set - using local development code. Set it before publishing.");
}
if (!adminConfigured && !devAdminFallbackAllowed()) {
  console.warn("  Admin: endpoints are disabled until ADMIN_UNLOCK_CODE is set.");
}
if (isProduction() && !email.emailReady) {
  console.warn("  Email: not configured in production. OTP access codes and password resets cannot be sent.");
}
console.log("");
console.log("  Busyness is running");
console.log(`  Local:    http://127.0.0.1:${PORT}`);
console.log(`  AI:       ${meta.aiReady ? meta.aiLabel : "built-in analyst engine (add GOOGLE_API_KEY or OPENAI_API_KEY for AI writing)"}`);
console.log(`  Email:    ${email.emailReady ? `Resend (${email.emailFrom})` : "not connected (add RESEND_API_KEY + EMAIL_FROM; OTP codes are logged only in local development)"}`);
console.log(`  Calls:    ${outbound.outboundReady ? "Bland AI connected" : "not connected (add BLAND_API_KEY)"}`);
console.log(`  Sheet:    ${getGoogleSheetMeta().googleSheetReady ? "Google Sheet sync configured" : "not connected (add GOOGLE_SHEET_WEBHOOK_URL + GOOGLE_SHEET_KEY)"}`);
const agentMail = getAgentMailMeta();
console.log(`  AgentMail: ${agentMail.agentMailReady ? `agent inbox ready${agentMail.agentMailInbox ? ` (${agentMail.agentMailInbox})` : ""} · replies via /api/webhooks/agentmail` : "not connected (add AGENTMAIL_API_KEY)"}`);
console.log(`  Static:   ${existsSync(PUBLIC_DIR) ? PUBLIC_DIR : "public folder missing — run bun run build"}`);
console.log("");
startAutomations();
