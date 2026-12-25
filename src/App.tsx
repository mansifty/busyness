import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, LogOut, RefreshCw } from "lucide-react";
import type {
  BusinessDetail,
  BusinessDetailResponse,
  BusinessInput,
  BusinessSummary,
  EmailResult,
  MetaResponse,
  User,
} from "../shared/types";
import { api } from "./api";
import { AuthView } from "./Auth";
import { Dashboard } from "./Dashboard";
import { Landing } from "./Landing";
import { LegalPage } from "./Legal";
import { Paywall } from "./Paywall";
import { Scene3D } from "./Scene3D";
import { SharePage } from "./SharePage";
import { Logo, Spinner } from "./ui";
import { Wizard } from "./Wizard";

type AuthMode = "signin" | "signup";
interface WizardState {
  mode: "create" | "edit";
  initial: BusinessInput | null;
}

const ANALYSIS_STAGES = [
  "Reading your business and website",
  "Building the P&L and product-level profit",
  "Adding financing, tax, and free cash flow",
  "Checking every product for hidden losses",
  "Testing the marketing economics",
  "Writing the boardroom plan",
];

function AnalyzingOverlay() {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setStage((s) => Math.min(ANALYSIS_STAGES.length - 1, s + 1)), 2600);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="analyzing-overlay" role="status" aria-live="polite">
      <div className="analyzing-bg" aria-hidden="true" />
      <Scene3D variant="hero" className="analyzing-scene" />
      <div className="analyzing-content">
        <Logo />
        <span className="eyebrow-pill"><RefreshCw size={14} className="spin" /> Busyness is doing the deep work</span>
        <h1>Turning your numbers into a boardroom answer.</h1>
        <div className="analyzing-stages">
          {ANALYSIS_STAGES.map((s, i) => (
            <div key={s} className={`analyzing-stage ${i < stage ? "done" : i === stage ? "active" : ""}`}>
              <span>{i < stage ? "✓" : i + 1}</span>
              <p>{s}</p>
            </div>
          ))}
        </div>
        <p className="analyzing-note">A full review usually takes 15–60 seconds.</p>
      </div>
    </div>
  );
}

function FullLoader({ label }: { label: string }) {
  return (
    <div className="full-loader">
      <Scene3D variant="mini" className="full-loader-scene" />
      <div className="full-loader-content">
        <Logo />
        <Spinner label={label} />
      </div>
    </div>
  );
}

export function App() {
  const shareMatch = window.location.pathname.match(/^\/share\/([A-Za-z0-9_-]{16,80})$/);
  const shareToken = shareMatch ? shareMatch[1] : null;

  const [booting, setBooting] = useState(true);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [businesses, setBusinesses] = useState<BusinessSummary[]>([]);
  const [detail, setDetail] = useState<BusinessDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [wizard, setWizard] = useState<WizardState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [flash, setFlash] = useState(false);
  const [emailStatus, setEmailStatus] = useState<EmailResult | null>(null);
  const [fatal, setFatal] = useState("");
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [m, ae] = await Promise.all([
        api.meta().catch(() => null),
        api.adminEmail().catch(() => null),
      ]);
      if (cancelled) return;
      setMeta(m);
      setAdminEmail(ae?.email ?? null);
      if (shareToken) {
        setBooting(false);
        return;
      }
      try {
        const me = await api.me();
        if (cancelled) return;
        setUser(me.user);
        const list = await api.businesses();
        if (cancelled) return;
        setBusinesses(list.businesses);
        if (list.businesses.length > 0) {
          const first = await api.business(list.businesses[0].id);
          if (!cancelled) setDetail(first);
        } else {
          setWizard({ mode: "create", initial: null });
        }
      } catch {
        // Not signed in: keep the landing page.
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shareToken]);

  async function bootWorkspace(u: User, preferredId?: string) {
    setFatal("");
    setDetailLoading(true);
    try {
      const list = await api.businesses();
      setBusinesses(list.businesses);
      const targetId =
        preferredId && list.businesses.some((b) => b.id === preferredId)
          ? preferredId
          : list.businesses[0]?.id;
      if (targetId) {
        const d = await api.business(targetId);
        setDetail(d);
        setEmailStatus(null);
        setWizard(null);
      } else {
        setDetail(null);
        setWizard({ mode: "create", initial: null });
      }
    } catch (err) {
      setFatal(err instanceof Error ? err.message : "Could not load your workspace.");
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleAuthSuccess(u: User) {
    setUser(u);
    setAuthMode(null);
    await bootWorkspace(u);
    void refreshMeta();
  }

  async function refreshMeta() {
    const m = await api.meta().catch(() => null);
    if (m) setMeta(m);
  }

  async function handleSelectBusiness(id: string) {
    if (detail?.business.id === id) return;
    setWizard(null);
    setFatal("");
    setDetailLoading(true);
    try {
      const d = await api.business(id);
      setDetail(d);
      setEmailStatus(null);
      setWizard(null);
    } catch (err) {
      setFatal(err instanceof Error ? err.message : "Could not open that business.");
    } finally {
      setDetailLoading(false);
    }
  }

  function openNewBusiness() {
    setSubmitError("");
    setWizard({ mode: "create", initial: null });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openEdit() {
    if (!detail) return;
    setSubmitError("");
    setWizard({ mode: "edit", initial: detail.input });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleWizardSubmit(input: BusinessInput) {
    if (!wizard) return;
    setSubmitting(true);
    setSubmitError("");
    if (wizard.mode === "create") {
      setAnalyzing(true);
      try {
        const created = await api.createBusiness(input);
        const list = await api.businesses().catch(() => null);
        if (list) setBusinesses(list.businesses);
        setDetail(created);
        setEmailStatus(created.emailStatus ?? null);
        setWizard(null);
        setFlash(true);
        window.setTimeout(() => setFlash(false), 1400);
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : "The analysis could not be completed. Try again.");
      } finally {
        setAnalyzing(false);
        setSubmitting(false);
      }
      return;
    }

    if (!detail) {
      setSubmitting(false);
      return;
    }
    try {
      const updated = await api.updateBusiness(detail.business.id, input);
      setDetail(updated);
      setEmailStatus(null);
      setWizard(null);
      const list = await api.businesses().catch(() => null);
      if (list) setBusinesses(list.businesses);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "The update could not be completed. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function refreshAccess(id?: string) {
    const list = await api.businesses();
    setBusinesses(list.businesses);
    const target = id || detail?.business.id;
    if (!target) return;
    const fresh = await api.business(target);
    setDetail(fresh);
    setEmailStatus(null);
  }

  async function handleDelete(id: string) {
    await api.deleteBusiness(id);
    const list = await api.businesses();
    setBusinesses(list.businesses);
    setEmailStatus(null);
    if (list.businesses.length > 0) {
      const next = await api.business(list.businesses[0].id);
      setDetail(next);
    } else {
      setDetail(null);
      setWizard({ mode: "create", initial: null });
    }
  }

  async function handleSignOut() {
    try {
      await api.logout();
    } catch {
      // Sign out locally even if the request fails.
    }
    setUser(null);
    setDetail(null);
    setBusinesses([]);
    setWizard(null);
    setEmailStatus(null);
    setAuthMode(null);
    setFatal("");
  }

  async function handleDeleteAccount(password: string) {
    await api.deleteAccount(password);
    setUser(null);
    setDetail(null);
    setBusinesses([]);
    setWizard(null);
    setEmailStatus(null);
    setAuthMode(null);
    setFatal("");
    void refreshMeta();
  }

  const legalMatch = window.location.pathname.match(/^\/(privacy|terms)\/?$/);
  if (legalMatch) return <LegalPage kind={legalMatch[1] as "privacy" | "terms"} meta={meta} />;

  if (shareToken) return <SharePage token={shareToken} meta={meta} />;

  if (booting) return <FullLoader label="Opening Busyness…" />;

  if (analyzing && wizard) {
    return <AnalyzingOverlay />;
  }

  if (user && wizard) {
    return (
      <Wizard
        initial={wizard.initial}
        mode={wizard.mode}
        meta={meta}
        submitting={submitting}
        submitError={submitError}
        onCancel={wizard.mode === "edit" ? () => setWizard(null) : undefined}
        onSubmit={handleWizardSubmit}
      />
    );
  }

  if (user && !detail) {
    return (
      <div className="full-loader-page">
        <FullLoader label={detailLoading ? "Opening workspace…" : "Preparing your workspace…"} />
        {fatal && <div className="alert alert-error fatal-alert"><AlertTriangle size={16} /> {fatal}</div>}
        <button className="btn btn-ghost full-loader-out" onClick={handleSignOut}><LogOut size={15} /> Sign out</button>
      </div>
    );
  }

  const isAdmin = !!user && !!adminEmail && user.email.toLowerCase() === adminEmail.toLowerCase();

  if (user && detail && detail.locked && !isAdmin) {
    return (
      <Paywall
        user={user}
        detail={detail}
        meta={meta}
        onEdit={openEdit}
        onNewBusiness={openNewBusiness}
        onSignOut={handleSignOut}
        onRefresh={() => refreshAccess(detail.business.id)}
      />
    );
  }

  if (user && detail) {
    return (
      <>
        {flash && <div className="analyze-flash" aria-hidden="true" />}
        <Dashboard
          user={user}
          meta={meta}
          businesses={businesses}
          detail={detail as BusinessDetail}
          emailStatus={emailStatus}
          onSelectBusiness={handleSelectBusiness}
          onNewBusiness={openNewBusiness}
          onEdit={openEdit}
          onDelete={handleDelete}
          onSignOut={handleSignOut}
          onDetailChange={(d) => {
            setDetail(d);
            setBusinesses((list) =>
              list.map((b) =>
                b.id === d.business.id
                  ? {
                      ...b,
                      name: d.business.name,
                      netProfit: d.metrics.netProfit,
                      revenue: d.metrics.totalRevenue,
                      healthScore: d.metrics.healthScore,
                      healthLabel: d.metrics.healthLabel,
                      updatedAt: d.business.updatedAt,
                    }
                  : b,
              ),
            );
          }}
          onEmailStatus={(s) => setEmailStatus(s)}
          onDeleteAccount={handleDeleteAccount}
          adminEmail={adminEmail}
        />
        <AnimatePresence>
          {detailLoading && (
            <motion.div className="detail-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Spinner label="Opening business…" />
            </motion.div>
          )}
          {fatal && (
            <motion.div className="toast toast-error" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <AlertTriangle size={15} /> {fatal}
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  if (authMode) {
    return (
      <AuthView
        mode={authMode}
        meta={meta}
        onModeChange={setAuthMode}
        onSuccess={handleAuthSuccess}
        onBack={() => setAuthMode(null)}
      />
    );
  }

  return <Landing meta={meta} onStart={(mode) => setAuthMode(mode)} />;
}
