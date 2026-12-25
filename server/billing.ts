import { createHmac, timingSafeEqual } from "node:crypto";
import { db, getBusinessRow, logAudit, type BusinessRow } from "./db";
import { PLANS, type BusinessAccess, type PlanInfo } from "../shared/types";

const DAY_MS = 24 * 60 * 60 * 1000;
export const RENEWAL_DAYS = 30;

export function isValidPlan(plan: string): plan is "diagnostic" | "retainer" {
  return plan === "diagnostic" || plan === "retainer";
}

export class BillingError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function getPlans(): PlanInfo[] {
  return PLANS.map((p) => {
    if (p.key === "diagnostic" && process.env.PLAN_DIAGNOSTIC_PRICE_LABEL) {
      return { ...p, priceLabel: process.env.PLAN_DIAGNOSTIC_PRICE_LABEL };
    }
    if (p.key === "retainer" && process.env.PLAN_RETAINER_PRICE_LABEL) {
      return { ...p, priceLabel: process.env.PLAN_RETAINER_PRICE_LABEL };
    }
    return p;
  });
}

export function stripeReady(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_PRICE_DIAGNOSTIC &&
      process.env.STRIPE_PRICE_RETAINER,
  );
}

export function getBillingMeta() {
  return {
    stripeReady: stripeReady(),
    paymentInstructions: process.env.PAYMENT_INSTRUCTIONS || "",
    bankDetails: {
      bankName: process.env.BANK_NAME || "",
      accountName: process.env.BANK_ACCOUNT_NAME || "",
      accountNumber: process.env.BANK_ACCOUNT_NUMBER || "",
      routing: process.env.BANK_ROUTING || "",
      swift: process.env.BANK_SWIFT || "",
    },
    plans: getPlans(),
    advisorWhatsapp: (process.env.ADVISOR_WHATSAPP_USERNAME || "mansifff").replace(/^@/, ""),
    advisorWhatsappPhone: (process.env.ADVISOR_WHATSAPP_PHONE || "").replace(/[^0-9]/g, ""),
  };
}

/**
 * Access is only active while a paid period is unexpired.
 * Auto-renew is a stored request/preference and never extends access by itself.
 * Only a confirmed payment (Stripe webhook, admin unlock, or OTP verified after payment) extends it.
 */
export function accessFromRow(row: {
  access_tier: string;
  paid_at: string | null;
  access_expires_at?: string | null;
  auto_renew?: number | boolean | null;
}): BusinessAccess {
  let tier: "locked" | "diagnostic" | "retainer" =
    row.access_tier === "retainer" ? "retainer" : row.access_tier === "diagnostic" ? "diagnostic" : "locked";
  const expiresAt = row.access_expires_at ?? null;
  if (tier !== "locked") {
    const when = expiresAt ? Date.parse(expiresAt) : NaN;
    if (!Number.isFinite(when) || when <= Date.now()) {
      tier = "locked";
    }
  }
  const plan = getPlans().find((p) => p.key === tier);
  return {
    tier,
    paid: tier !== "locked",
    planName: plan?.name ?? "Locked",
    paidAt: row.paid_at,
    expiresAt,
    autoRenew: tier === "retainer" && Boolean(row.auto_renew),
  };
}

/**
 * Record a confirmed payment and extend access once.
 * - Same payment reference replayed: ignored (idempotent).
 * - Retainer with a Stripe period end: access ends at that period end (never stacked).
 * - Retainer without a period end: one 30-day cycle from the current expiry if still active.
 * - Diagnostic: one 7-day cycle; cannot stack while active.
 */
export function markBusinessPaid(
  businessId: string,
  plan: string,
  paymentRef: string,
  options: { periodEnd?: string | null; extendActive?: boolean; autoRenew?: boolean } = {},
): boolean {
  const tier = plan === "retainer" ? "retainer" : "diagnostic";
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const existing = getAnyBusinessRow(businessId) as BusinessRow | null;
  if (!existing) return false;
  const ref = paymentRef.slice(0, 200);
  if (ref && existing.payment_ref === ref) return false;

  const existingExpiryMs = existing.access_expires_at ? Date.parse(existing.access_expires_at) : NaN;
  const activeSameTier =
    existing.access_tier === tier && Number.isFinite(existingExpiryMs) && existingExpiryMs > nowMs;
  const fromMs = activeSameTier ? existingExpiryMs : nowMs;

  let expiresMs: number;
  if (tier === "retainer") {
    const periodMs = options.periodEnd ? Date.parse(options.periodEnd) : NaN;
    if (Number.isFinite(periodMs) && periodMs > nowMs) {
      expiresMs = Math.max(fromMs, periodMs);
    } else if (options.extendActive === false) {
      // Subscription checkout: one fresh cycle only when not already active; never add a second cycle.
      expiresMs = activeSameTier ? existingExpiryMs : nowMs + RENEWAL_DAYS * DAY_MS;
    } else {
      expiresMs = fromMs + RENEWAL_DAYS * DAY_MS;
    }
  } else {
    expiresMs = Math.max(fromMs, nowMs + 7 * DAY_MS);
  }

  const expires = new Date(expiresMs).toISOString();
  const autoRenewValue =
    tier === "retainer" ? (options.autoRenew === undefined ? (existing.auto_renew ? 1 : 0) : options.autoRenew ? 1 : 0) : 0;
  const result = db
    .query(
      `UPDATE businesses SET access_tier = ?, paid_at = COALESCE(paid_at, ?), plan = ?, payment_ref = ?, access_expires_at = ?, auto_renew = ?, renewed_at = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(
      tier,
      now,
      tier,
      ref,
      expires,
      autoRenewValue,
      now,
      now,
      businessId,
    );
  if (result.changes > 0) {
    logAudit("payment.recorded", {
      actor: "payment",
      businessId,
      detail: { plan: tier, ref, expiresAt: expires, autoRenew: Boolean(autoRenewValue), previousTier: existing.access_tier },
    });
  }
  return result.changes > 0;
}

export function getAnyBusinessRow(businessId: string) {
  return (db.query("SELECT * FROM businesses WHERE id = ?").get(businessId) as any) ?? null;
}

export { getBusinessRow };

export async function createCheckout(args: {
  businessId: string;
  plan: string;
  email: string;
  origin: string;
}): Promise<{ url: string }> {
  if (args.plan !== "diagnostic" && args.plan !== "retainer") {
    throw new BillingError(400, "Choose a valid plan.");
  }
  const secret = process.env.STRIPE_SECRET_KEY;
  const priceId = args.plan === "retainer" ? process.env.STRIPE_PRICE_RETAINER : process.env.STRIPE_PRICE_DIAGNOSTIC;
  if (!secret || !priceId) {
    const manual = process.env.PAYMENT_INSTRUCTIONS;
    throw new BillingError(
      503,
      manual
        ? `Online card checkout is not connected yet. ${manual} Your report is saved and unlocks as soon as payment is confirmed.`
        : "Online card checkout is not connected yet. Your report is saved. Add Stripe keys in .env.local, or contact us for an invoice to unlock it.",
    );
  }
  const form = new URLSearchParams();
  form.set("mode", args.plan === "retainer" ? "subscription" : "payment");
  form.set("line_items[0][price]", priceId);
  form.set("line_items[0][quantity]", "1");
  form.set("client_reference_id", args.businessId);
  form.set("metadata[business_id]", args.businessId);
  form.set("metadata[plan]", args.plan);
  form.set("subscription_data[metadata][business_id]", args.businessId);
  form.set("success_url", `${args.origin}/?paid=1&business=${encodeURIComponent(args.businessId)}`);
  form.set("cancel_url", `${args.origin}/?checkout=cancelled&business=${encodeURIComponent(args.businessId)}`);
  if (args.email) form.set("customer_email", args.email);

  let response: Response;
  try {
    response = await fetch(`${(process.env.STRIPE_API_BASE || "https://api.stripe.com").replace(/\/$/, "")}/v1/checkout/sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": `bb-${args.businessId}-${args.plan}-${Date.now()}`,
      },
      body: form.toString(),
    });
  } catch {
    throw new BillingError(502, "Could not reach Stripe. Try again in a moment.");
  }
  const data = (await response.json().catch(() => null)) as { url?: string; error?: { message?: string } } | null;
  if (!response.ok || !data?.url) {
    throw new BillingError(502, data?.error?.message || "Stripe could not start the checkout. Try again.");
  }
  return { url: data.url };
}

/** Stop or resume Stripe's automatic renewal so a local toggle matches real billing. */
export async function updateStripeSubscriptionAutoRenew(
  subscriptionId: string,
  enabled: boolean,
): Promise<{ ok: boolean; message: string }> {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    return { ok: false, message: "Stripe is not connected, so this subscription cannot be changed here." };
  }
  const base = (process.env.STRIPE_API_BASE || "https://api.stripe.com").replace(/\/$/, "");
  try {
    const response = await fetch(`${base}/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ cancel_at_period_end: enabled ? "false" : "true" }).toString(),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    if (!response.ok) {
      return { ok: false, message: data?.error?.message || "Stripe could not update the subscription. Try again." };
    }
    return { ok: true, message: enabled ? "Auto-renew resumed in Stripe." : "Auto-renew cancelled in Stripe." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? `Could not reach Stripe: ${error.message}`.slice(0, 200) : "Could not reach Stripe.",
    };
  }
}

/** Cancel a live Stripe subscription immediately (used before an account is deleted). */
export async function cancelStripeSubscription(
  subscriptionId: string,
): Promise<{ ok: boolean; message: string }> {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    return { ok: false, message: "Stripe is not connected, so the subscription cannot be cancelled here." };
  }
  const base = (process.env.STRIPE_API_BASE || "https://api.stripe.com").replace(/\/$/, "");
  try {
    const response = await fetch(`${base}/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(15000),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    if (!response.ok) {
      return { ok: false, message: data?.error?.message || "Stripe could not cancel the subscription. Try again." };
    }
    return { ok: true, message: "Subscription cancelled in Stripe." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? `Could not reach Stripe: ${error.message}`.slice(0, 200) : "Could not reach Stripe.",
    };
  }
}

export function verifyStripeWebhook(payload: string, header: string | null): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const timestamp = parts.find((p) => p[0] === "t")?.[1] || "";
  const signatures = parts.filter((p) => p[0] === "v1").map((p) => p[1] || "");
  if (!timestamp || signatures.length === 0) return false;
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  try {
    return signatures.some((sig) => {
      const a = Buffer.from(sig, "utf8");
      const b = Buffer.from(expected, "utf8");
      return a.length === b.length && timingSafeEqual(a, b);
    });
  } catch {
    return false;
  }
}

export type ProductValueItem = {
  label: string;
  asIs: string;
  target: string;
  gap: string;
  benchmark: { tier: string; value: string };
  competitorTarget: string;
  status: "on-track" | "behind" | "at-risk";
};

export function validateHandoverToken(token: string): boolean {
  const configured = process.env.PRODUCT_HANDOVER_TOKEN || "";
  if (!token || !configured) return false;
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(configured, "utf8");
  try {
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
