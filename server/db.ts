import "./env";
import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomToken, sha256, SESSION_TTL_SECONDS } from "./security";

const DB_PATH = process.env.DATABASE_PATH || join(process.cwd(), "data", "busybusiness.sqlite");
mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH, { create: true });

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);

  CREATE TABLE IF NOT EXISTS businesses (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    sector TEXT NOT NULL,
    country TEXT NOT NULL,
    currency TEXT NOT NULL,
    website_enc TEXT,
    data_enc TEXT NOT NULL,
    snapshot_enc TEXT,
    analysis_enc TEXT NOT NULL,
    analysis_source TEXT NOT NULL,
    analysis_model TEXT,
    analysis_provider TEXT,
    analysis_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_businesses_user ON businesses(user_id);

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
    content_enc TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_messages_business ON messages(business_id, created_at);

  CREATE TABLE IF NOT EXISTS prospects (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    role TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    website TEXT NOT NULL,
    sector TEXT NOT NULL,
    status TEXT NOT NULL,
    notes_enc TEXT NOT NULL,
    brief_enc TEXT NOT NULL,
    call_id TEXT,
    call_provider TEXT,
    call_status TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_prospects_user ON prospects(user_id);

  CREATE TABLE IF NOT EXISTS emails (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    to_enc TEXT NOT NULL,
    subject TEXT NOT NULL,
    status TEXT NOT NULL,
    provider TEXT,
    provider_id TEXT,
    error TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_password_resets_email ON password_resets(email);

  CREATE TABLE IF NOT EXISTS access_otps (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    business_id TEXT NOT NULL,
    plan TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_access_otps_email ON access_otps(email);

  CREATE TABLE IF NOT EXISTS audit_log (
    id TEXT PRIMARY KEY,
    event TEXT NOT NULL,
    actor TEXT NOT NULL,
    business_id TEXT,
    detail TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
`);

// Safe migration for databases created before the client share link existed.
const businessColumns = db.query("PRAGMA table_info(businesses)").all() as { name: string }[];
if (!businessColumns.some((c) => c.name === "share_token")) {
  db.exec("ALTER TABLE businesses ADD COLUMN share_token TEXT");
}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_businesses_share ON businesses(share_token)");

// Paid access columns. Existing records start locked until payment is confirmed.
const paidColumns = db.query("PRAGMA table_info(businesses)").all() as { name: string }[];
if (!paidColumns.some((c) => c.name === "access_tier")) {
  db.exec("ALTER TABLE businesses ADD COLUMN access_tier TEXT NOT NULL DEFAULT 'locked'");
}
if (!paidColumns.some((c) => c.name === "paid_at")) {
  db.exec("ALTER TABLE businesses ADD COLUMN paid_at TEXT");
}
if (!paidColumns.some((c) => c.name === "plan")) {
  db.exec("ALTER TABLE businesses ADD COLUMN plan TEXT");
}
if (!paidColumns.some((c) => c.name === "payment_ref")) {
  db.exec("ALTER TABLE businesses ADD COLUMN payment_ref TEXT");
}
if (!paidColumns.some((c) => c.name === "access_expires_at")) {
  db.exec("ALTER TABLE businesses ADD COLUMN access_expires_at TEXT");
}
if (!paidColumns.some((c) => c.name === "auto_renew")) {
  db.exec("ALTER TABLE businesses ADD COLUMN auto_renew INTEGER NOT NULL DEFAULT 0");
}
if (!paidColumns.some((c) => c.name === "renewed_at")) {
  db.exec("ALTER TABLE businesses ADD COLUMN renewed_at TEXT");
}
if (!paidColumns.some((c) => c.name === "stripe_subscription_id")) {
  db.exec("ALTER TABLE businesses ADD COLUMN stripe_subscription_id TEXT");
}
if (!paidColumns.some((c) => c.name === "stripe_customer_id")) {
  db.exec("ALTER TABLE businesses ADD COLUMN stripe_customer_id TEXT");
}
db.exec("UPDATE businesses SET access_tier = 'retainer' WHERE access_tier = 'paid'");

// Paid rows without an expiry must not stay open forever. Backfill from paid_at, or lock.
const missingExpiry = db
  .query("SELECT id, access_tier, paid_at FROM businesses WHERE access_tier IN ('diagnostic', 'retainer') AND access_expires_at IS NULL")
  .all() as { id: string; access_tier: string; paid_at: string | null }[];
for (const row of missingExpiry) {
  const paidMs = row.paid_at ? Date.parse(row.paid_at) : NaN;
  if (!Number.isFinite(paidMs)) {
    db.query("UPDATE businesses SET access_tier = 'locked', plan = NULL WHERE id = ?").run(row.id);
    continue;
  }
  const days = row.access_tier === "retainer" ? 30 : 7;
  db.query("UPDATE businesses SET access_expires_at = ?, plan = COALESCE(plan, access_tier) WHERE id = ?").run(
    new Date(paidMs + days * 24 * 60 * 60 * 1000).toISOString(),
    row.id,
  );
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface BusinessRow {
  id: string;
  user_id: string;
  name: string;
  sector: string;
  country: string;
  currency: string;
  website_enc: string | null;
  data_enc: string;
  snapshot_enc: string | null;
  analysis_enc: string;
  analysis_source: string;
  analysis_model: string | null;
  analysis_provider: string | null;
  analysis_at: string;
  share_token: string | null;
  access_tier: string;
  paid_at: string | null;
  plan: string | null;
  payment_ref: string | null;
  access_expires_at: string | null;
  auto_renew: number;
  renewed_at: string | null;
  stripe_subscription_id?: string | null;
  stripe_customer_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
}

export async function hashPassword(password: string): Promise<string> {
  return Bun.password.hash(password, { algorithm: "argon2id", memoryCost: 65536, timeCost: 2 });
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(password, hash);
  } catch {
    return false;
  }
}

export function createUser(name: string, email: string, passwordHash: string): UserRow {
  const user: UserRow = {
    id: crypto.randomUUID(),
    name,
    email,
    password_hash: passwordHash,
    created_at: new Date().toISOString(),
  };
  db.query(
    "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(user.id, user.name, user.email, user.password_hash, user.created_at);
  return user;
}

export function findUserByEmail(email: string): UserRow | null {
  return (db.query("SELECT * FROM users WHERE email = ?").get(email) as UserRow | null) ?? null;
}

export function findUserById(id: string): UserRow | null {
  return (db.query("SELECT * FROM users WHERE id = ?").get(id) as UserRow | null) ?? null;
}

export function updateUserPassword(userId: string, passwordHash: string): void {
  db.query("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, userId);
  deleteSessionsForUser(userId);
}

export function createPasswordReset(email: string, codeHash: string, ttlMs: number): void {
  db.query("DELETE FROM password_resets WHERE email = ?").run(email);
  db.query(
    "INSERT INTO password_resets (id, email, code_hash, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, ?)",
  ).run(crypto.randomUUID(), email, codeHash, Date.now() + ttlMs, new Date().toISOString());
}

export function consumePasswordReset(email: string, codeHash: string): boolean {
  // Atomic single-use: only one request can flip used from 0 to 1, and only before expiry.
  const result = db
    .query("UPDATE password_resets SET used = 1 WHERE email = ? AND code_hash = ? AND used = 0 AND expires_at > ?")
    .run(email, codeHash, Date.now());
  return result.changes > 0;
}

export function createSession(userId: string): { token: string; maxAge: number } {
  const token = randomToken(32);
  const id = crypto.randomUUID();
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  db.query(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(id, userId, sha256(token), expiresAt, new Date().toISOString());
  return { token, maxAge: SESSION_TTL_SECONDS };
}

export function getUserBySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const row = db
    .query(
      `SELECT u.id, u.name, u.email, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get(sha256(token)) as (SessionUser & { expires_at: number }) | null;
  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    db.query("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
    return null;
  }
  return { id: row.id, name: row.name, email: row.email };
}

export function deleteSession(token: string | undefined): void {
  if (!token) return;
  db.query("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
}

export function listBusinessRows(userId: string): BusinessRow[] {
  return db
    .query("SELECT * FROM businesses WHERE user_id = ? ORDER BY updated_at DESC")
    .all(userId) as BusinessRow[];
}

export function listAllBusinessRows(): BusinessRow[] {
  return db
    .query("SELECT * FROM businesses ORDER BY updated_at DESC")
    .all() as BusinessRow[];
}

export function listAllUsers(): UserRow[] {
  return db.query("SELECT * FROM users ORDER BY created_at DESC").all() as UserRow[];
}

export function getBusinessRowById(businessId: string): BusinessRow | null {
  return (db.query("SELECT * FROM businesses WHERE id = ?").get(businessId) as BusinessRow | null) ?? null;
}

export function adminGrantMembership(businessId: string, plan: string, durationDays: number): boolean {
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const tier = plan === "retainer" ? "retainer" : "diagnostic";
  const days = Number.isFinite(durationDays) && durationDays > 0 ? Math.floor(durationDays) : tier === "retainer" ? 30 : 7;
  const expires = new Date(nowMs + days * 24 * 60 * 60 * 1000).toISOString();
  const result = db
    .query(
      `UPDATE businesses SET access_tier = ?, paid_at = COALESCE(paid_at, ?), plan = ?, access_expires_at = ?, payment_ref = COALESCE(payment_ref, ?), renewed_at = ?, updated_at = ? WHERE id = ?`,
    )
    .run(tier, now, tier, expires, `admin-membership-${Date.now()}`, now, now, businessId);
  return result.changes > 0;
}

export function adminRevokeAccess(businessId: string): boolean {
  const now = new Date().toISOString();
  const result = db
    .query(
      `UPDATE businesses SET access_tier = 'locked', paid_at = NULL, access_expires_at = NULL, auto_renew = 0, updated_at = ? WHERE id = ?`,
    )
    .run(now, businessId);
  return result.changes > 0;
}


export function getBusinessRow(userId: string, businessId: string): BusinessRow | null {
  return (
    (db
      .query("SELECT * FROM businesses WHERE id = ? AND user_id = ?")
      .get(businessId, userId) as BusinessRow | null) ?? null
  );
}

export function getBusinessRowByShareToken(token: string): BusinessRow | null {
  return (
    (db
      .query("SELECT * FROM businesses WHERE share_token = ?")
      .get(token) as BusinessRow | null) ?? null
  );
}

export function setBusinessStripeIds(
  businessId: string,
  subscriptionId: string | null,
  customerId: string | null,
): void {
  if (!subscriptionId && !customerId) return;
  db.query(
    `UPDATE businesses SET stripe_subscription_id = COALESCE(?, stripe_subscription_id),
       stripe_customer_id = COALESCE(?, stripe_customer_id), updated_at = ? WHERE id = ?`,
  ).run(subscriptionId, customerId, new Date().toISOString(), businessId);
}

export interface AuditEntry {
  id: string;
  event: string;
  actor: string;
  business_id: string | null;
  detail: string | null;
  created_at: string;
}

/** Records an admin or payment event. Never pass secrets or one-time codes here. */
export function logAudit(
  event: string,
  opts: { actor?: string; businessId?: string | null; detail?: unknown } = {},
): void {
  try {
    const detail = opts.detail === undefined ? null : JSON.stringify(opts.detail).slice(0, 4000);
    db.query(
      "INSERT INTO audit_log (id, event, actor, business_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      crypto.randomUUID(),
      event.slice(0, 80),
      (opts.actor || "system").slice(0, 200),
      opts.businessId ?? null,
      detail,
      new Date().toISOString(),
    );
  } catch (error) {
    // Auditing must never break the main action.
    console.error("[Busyness] Audit log write failed:", error);
  }
}

export function listAuditLog(limit = 100): AuditEntry[] {
  return db
    .query("SELECT * FROM audit_log ORDER BY created_at DESC, rowid DESC LIMIT ?")
    .all(limit) as AuditEntry[];
}

export function setBusinessShareToken(userId: string, businessId: string, token: string | null): boolean {
  const result = db
    .query("UPDATE businesses SET share_token = ?, updated_at = ? WHERE id = ? AND user_id = ?")
    .run(token, new Date().toISOString(), businessId, userId);
  return result.changes > 0;
}

/** Deletes an account and all of its records. Callers must cancel any live Stripe subscription first. */
export function deleteUserAccount(userId: string, email: string): boolean {
  const run = db.transaction(() => {
    const businessIds = (
      db.query("SELECT id FROM businesses WHERE user_id = ?").all(userId) as { id: string }[]
    ).map((row) => row.id);
    for (const id of businessIds) {
      db.query("DELETE FROM access_otps WHERE business_id = ?").run(id);
      db.query("DELETE FROM audit_log WHERE business_id = ?").run(id);
    }
    db.query("DELETE FROM audit_log WHERE actor = ?").run(email);
    db.query("DELETE FROM access_otps WHERE email = ?").run(email);
    db.query("DELETE FROM password_resets WHERE email = ?").run(email);
    // Sessions, businesses, messages, prospects and emails cascade from the user row.
    const result = db.query("DELETE FROM users WHERE id = ?").run(userId);
    return result.changes > 0;
  });
  return run();
}

export function deleteEmailLogsForBusiness(businessId: string): void {
  db.query("DELETE FROM emails WHERE business_id = ?").run(businessId);
}

export function deleteBusinessRow(userId: string, businessId: string): boolean {
  db.query("DELETE FROM access_otps WHERE business_id = ?").run(businessId);
  const result = db
    .query("DELETE FROM businesses WHERE id = ? AND user_id = ?")
    .run(businessId, userId);
  return result.changes > 0;
}

export function deleteSessionsForUser(userId: string): void {
  db.query("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

export function cleanupExpiredSessions(): void {
  db.query("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
}

export function countBusinesses(userId: string): number {
  const row = db
    .query("SELECT COUNT(*) AS count FROM businesses WHERE user_id = ?")
    .get(userId) as { count: number };
  return row?.count ?? 0;
}

export function createAccessOtp(email: string, businessId: string, plan: string, codeHash: string, ttlMs: number): void {
  const now = new Date().toISOString();
  db.query("DELETE FROM access_otps WHERE expires_at <= ?").run(Date.now());
  // Only the newest code for this email and business stays valid.
  db.query("DELETE FROM access_otps WHERE email = ? AND business_id = ? AND used = 0").run(email, businessId);
  db.query(
    `INSERT INTO access_otps (id, email, business_id, plan, code_hash, expires_at, used, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(crypto.randomUUID(), email, businessId, plan, codeHash, Date.now() + ttlMs, now);
}

export function findValidAccessOtp(email: string, codeHash: string): { id: string; businessId: string; plan: string } | null {
  const row = db
    .query("SELECT id, business_id, plan FROM access_otps WHERE email = ? AND code_hash = ? AND used = 0 AND expires_at > ? ORDER BY created_at DESC LIMIT 1")
    .get(email, codeHash, Date.now()) as { id: string; business_id: string; plan: string } | null;
  if (!row) return null;
  return { id: row.id, businessId: row.business_id, plan: row.plan };
}

export function markAccessOtpUsed(id: string): boolean {
  const result = db.query("UPDATE access_otps SET used = 1 WHERE id = ? AND used = 0").run(id);
  return result.changes > 0;
}

/** Sets a paid period after a verified payment. Does not touch auto-renew or extend on its own. */
export function setBusinessAccessExpiry(
  businessId: string,
  plan: string,
  expiresAt: string,
  paymentRef?: string,
): boolean {
  const now = new Date().toISOString();
  const tier = plan === "retainer" ? "retainer" : "diagnostic";
  const result = db
    .query(
      `UPDATE businesses SET access_tier = ?, paid_at = COALESCE(paid_at, ?), plan = ?, access_expires_at = ?, payment_ref = COALESCE(?, payment_ref), renewed_at = ?, updated_at = ? WHERE id = ?`,
    )
    .run(tier, now, tier, expiresAt, paymentRef ? paymentRef.slice(0, 200) : null, now, now, businessId);
  return result.changes > 0;
}

// Admin per-client notes storage.
db.exec(`
  CREATE TABLE IF NOT EXISTS admin_client_notes (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    note TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_admin_client_notes_business ON admin_client_notes(business_id, created_at);");

export interface AdminClientNoteRow {
  id: string;
  business_id: string;
  note: string;
  created_by: string;
  created_at: string;
}

export function createAdminClientNote(businessId: string, note: string, createdBy: string): string {
  const id = crypto.randomUUID();
  db.query("INSERT INTO admin_client_notes (id, business_id, note, created_by, created_at) VALUES (?, ?, ?, ?, ?)").run(
    id,
    businessId,
    note.slice(0, 2000),
    createdBy.slice(0, 200),
    new Date().toISOString(),
  );
  return id;
}

export function listAdminClientNotes(businessId: string): AdminClientNoteRow[] {
  return db
    .query("SELECT * FROM admin_client_notes WHERE business_id = ? ORDER BY created_at DESC")
    .all(businessId) as AdminClientNoteRow[];
}

export function deleteAdminClientNote(id: string): boolean {
  const result = db.query("DELETE FROM admin_client_notes WHERE id = ?").run(id);
  return result.changes > 0;
}
