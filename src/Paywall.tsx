import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lock,
  LogOut,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PLANS, type BusinessAccess, type LockedBusinessDetail, type MetaResponse, type User } from "../shared/types";
import { computeMetrics, formatMoney, formatPct } from "../shared/calc";
import { api } from "./api";
import { Scene3D } from "./Scene3D";
import { Logo, Spinner } from "./ui";

export function Paywall({
  user,
  detail,
  meta,
  onEdit,
  onNewBusiness,
  onSignOut,
  onRefresh,
}: {
  user: User;
  detail: LockedBusinessDetail;
  meta: MetaResponse | null;
  onEdit: () => void;
  onNewBusiness: () => void;
  onSignOut: () => void;
  onRefresh: () => Promise<void>;
}) {
  const [selectedPlan, setSelectedPlan] = useState<"diagnostic" | "retainer" | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const otpEmail = user.email;
  const [otpCode, setOtpCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const plans = meta?.plans?.length ? meta.plans : PLANS;
  const bank = meta?.bankDetails;

  function choosePlan(plan: "diagnostic" | "retainer") {
    setSelectedPlan(plan);
    setError("");
    setNotice("");
  }

  async function refreshAccess() {
    if (refreshing) return;
    setRefreshing(true);
    setError("");
    try {
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check payment status.");
    } finally {
      setRefreshing(false);
    }
  }

  const access: BusinessAccess = detail.access;
  const brief = detail.input;
  const productCount = brief.products.filter((p) => p.name).length;
  const glimpseMetrics = computeMetrics(brief);
  const glimpseCurrency = glimpseMetrics.currency;

  return (
    <div className="paywall-page">
      <div className="paywall-bg" aria-hidden="true" />
      <Scene3D variant="hero" className="paywall-scene" />
      <header className="paywall-top">
        <Logo />
        <div className="paywall-user">
          <span>{user.name}</span>
          <button className="btn btn-ghost btn-sm" onClick={onSignOut}><LogOut size={14} /> Sign out</button>
        </div>
      </header>

      <main className="paywall-main">
        <motion.div className="paywall-hero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
          <span className="eyebrow-pill"><Sparkles size={14} /> Private review · {brief.businessName}</span>
          <h1>Your review is ready.<br /><span className="grad-text">Unlock it when you are ready.</span></h1>
          <p className="paywall-lead">
            Our senior analyst work is paid work. We do not give away the diagnosis for free.
            Choose the plan that fits. Your numbers stay encrypted and private.
          </p>
          <div className="paywall-preview glass">
            <div className="paywall-lock"><Lock size={18} /></div>
            <div>
              <strong>{brief.businessName} · {brief.sector}</strong>
              <span>
                {productCount} product{productCount === 1 ? "" : "s"} analysed · {brief.country} · {brief.currency}.
                Full report, product verdicts, marketing plan, Boardroom Mode, and client tools are locked.
              </span>
            </div>
            <span className="pill pill-locked">Locked</span>
          </div>
        </motion.div>

        <motion.div className="paywall-glimpse glass" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 }}>
          <div className="paywall-glimpse-head">
            <span className="section-kicker"><Sparkles size={13} /> A glimpse of your review</span>
            <span className="pill pill-locked">Preview only</span>
          </div>
          <p className="paywall-glimpse-note">Here is a small taste of what the full report contains. Unlock to see every number, verdict, and action.</p>
          <div className="paywall-glimpse-grid">
            <div className="glimpse-card">
              <span className="glimpse-label">Health score</span>
              <strong className="glimpse-value glimpse-blur">{glimpseMetrics.healthScore}/100</strong>
              <span className="glimpse-sub">{glimpseMetrics.healthLabel}</span>
            </div>
            <div className="glimpse-card">
              <span className="glimpse-label">Revenue</span>
              <strong className="glimpse-value glimpse-blur">{formatMoney(glimpseMetrics.totalRevenue, glimpseCurrency)}</strong>
              <span className="glimpse-sub">Monthly</span>
            </div>
            <div className="glimpse-card">
              <span className="glimpse-label">Gross margin</span>
              <strong className="glimpse-value glimpse-blur">{formatPct(glimpseMetrics.grossMarginPct)}</strong>
              <span className="glimpse-sub">Of revenue</span>
            </div>
            <div className="glimpse-card">
              <span className="glimpse-label">Net profit</span>
              <strong className="glimpse-value glimpse-blur">{formatMoney(glimpseMetrics.netProfit, glimpseCurrency)}</strong>
              <span className="glimpse-sub">After all costs</span>
            </div>
          </div>
          <div className="glimpse-finding">
            <span className="glimpse-finding-label">Full report includes</span>
            <p className="glimpse-finding-text">Product verdicts, marketing plan, Boardroom Mode, X-Ray Signals, corrected KPIs, and a 14-day action plan — all locked.</p>
          </div>
        </motion.div>

        <div className="pricing-grid paywall-pricing">
          {plans.map((plan, i) => (
            <motion.div
              key={plan.key}
              className={`price-card glass ${plan.key === "diagnostic" ? "featured" : ""}`}
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 + i * 0.08 }}
            >
              {plan.key === "diagnostic" && <span className="price-tag">Most chosen</span>}
              <span className="price-name">{plan.name}</span>
              <div className="price-value">{plan.priceLabel}<span>{plan.billing}</span></div>
              <p className="price-tagline">{plan.tagline}</p>
              <ul className="price-features">
                {plan.features.map((f) => (
                  <li key={f}><Check size={15} /> {f}</li>
                ))}
              </ul>
              <button
                className={`btn ${plan.key === "diagnostic" ? "btn-primary" : "btn-ghost"} btn-lg btn-block`}
                onClick={() => choosePlan(plan.key)}
              >
                {selectedPlan === plan.key ? "Selected" : plan.key === "diagnostic" ? "Choose this plan" : "Choose this plan"} <ArrowRight size={17} />
              </button>
            </motion.div>
          ))}
        </div>

        {error && (
          <div className="alert alert-error paywall-alert" role="alert">
            {error}
            {meta?.paymentInstructions && <div className="paywall-instructions">{meta.paymentInstructions}</div>}
          </div>
        )}

        {selectedPlan && (
          <div className="paywall-bank glass">
            <h3>Pay by bank transfer</h3>
            <p>
              You chose the <strong>{plans.find((p) => p.key === selectedPlan)?.name}</strong> plan.
              Transfer the fee by bank transfer. After the transfer, click "I have paid — check my access".
            </p>
            {bank && (bank.bankName || bank.accountNumber) ? (
              <div className="bank-details">
                {bank.bankName && <div><span>Bank</span><strong>{bank.bankName}</strong></div>}
                {bank.accountName && <div><span>Account name</span><strong>{bank.accountName}</strong></div>}
                {bank.accountNumber && <div><span>Account number</span><strong>{bank.accountNumber}</strong></div>}
                {bank.routing && <div><span>Routing</span><strong>{bank.routing}</strong></div>}
                {bank.swift && <div><span>SWIFT</span><strong>{bank.swift}</strong></div>}
                <div><span>Reference</span><strong>{detail.business.id}</strong></div>
              </div>
            ) : (
              <p className="paywall-instructions">
                {meta?.paymentInstructions || "Contact us for bank transfer details. Use your business id as the payment reference."}
              </p>
            )}
            <p className="tiny-note">Payment is confirmed manually by the analyst. Your report unlocks after confirmation.</p>
          </div>
        )}

        {access && !access.paid && (
          <div className="paywall-paid-check">
            <p>Already paid by bank transfer?</p>
            <div className="otp-verify-row">
              <input
                type="email"
                placeholder="Your account email"
                value={otpEmail}
                readOnly
                className="otp-input"
              />
              <input
                type="text"
                placeholder="6-digit code"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="otp-input"
                maxLength={6}
              />
              <button
                className="btn btn-primary"
                onClick={async () => {
                  if (!otpEmail || !otpCode) { setError("Enter email and code."); return; }
                  setVerifying(true);
                  setError("");
                  try {
                    const res = await api.verifyAccessOtp(otpEmail, otpCode);
                    if (res.ok) {
                      setOtpCode("");
                      setNotice(
                        res.businessId === detail.business.id
                          ? "Access granted. Opening your dashboard..."
                          : "Access granted for another business in your account. Switch to it to open the dashboard.",
                      );
                      await onRefresh();
                    }
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Invalid code.");
                  } finally {
                    setVerifying(false);
                  }
                }}
                disabled={verifying}
              >
                {verifying ? <Spinner label="Verifying…" /> : <>Verify & unlock</>}
              </button>
            </div>
            <p className="tiny-note">Enter the code sent to your account email after payment confirmation. Single purchase = 7 days access. Monthly = 30 days access; each renewal starts after the next payment is confirmed.</p>
          </div>
        )}

        <div className="paywall-privacy glass">
          <ShieldCheck size={20} />
          <div>
            <strong>Private by design.</strong>
            <p>
              Your inputs and report are encrypted with AES-256-GCM and visible only to your account.
              We never sell your data. Client links are read-only and you can revoke them at any time.
              Your paid review is for one business. Decision support only, not audited accounts.
            </p>
            <p className="tiny-note">
              Read the <a href="/privacy">Privacy Policy</a> and the <a href="/terms">Terms of Service</a>.
            </p>
          </div>
        </div>

        <div className="paywall-footer-actions">
          <button className="btn btn-ghost btn-sm" onClick={onEdit}><Pencil size={14} /> Edit the numbers before paying</button>
          <button className="btn btn-ghost btn-sm" onClick={onNewBusiness}>Add another business</button>
          <button className="btn btn-ghost btn-sm" onClick={() => { window.location.href = "/"; }}><ArrowLeft size={14} /> Back to home</button>
        </div>
        <p className="paywall-meta">
          Prepared by {detail.advisorName || user.name} · Private and confidential · {brief.country} · {brief.currency}
        </p>
        {notice && (
          <div className="alert" style={{ background: "rgba(255,159,26,.1)", border: "1px solid rgba(255,159,26,.3)", color: "#ffe2c6" }}>
            {notice}
          </div>
        )}
      </main>
    </div>
  );
}
