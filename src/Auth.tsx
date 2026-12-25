import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, Lock, Mail, ShieldCheck, User as UserIcon } from "lucide-react";
import { api } from "./api";
import type { MetaResponse, User } from "../shared/types";
import { Scene3D } from "./Scene3D";
import { Logo, Spinner } from "./ui";

export function AuthView({
  mode,
  meta,
  onModeChange,
  onSuccess,
  onBack,
}: {
  mode: "signin" | "signup";
  meta: MetaResponse | null;
  onModeChange: (mode: "signin" | "signup") => void;
  onSuccess: (user: User) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"auth" | "forgot" | "reset">("auth");
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState("");

  function resetFlow() {
    setView("auth");
    setResetEmail("");
    setResetCode("");
    setNewPassword("");
    setNotice("");
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result =
        mode === "signup" ? await api.register(name, email, password) : await api.login(email, password);
      onSuccess(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function sendCode(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await api.forgotPassword(resetEmail || email);
      setNotice("If an account exists for that email, a 6-digit code has been sent. Enter it below.");
      setView("reset");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send code.");
    } finally {
      setBusy(false);
    }
  }

  async function doReset(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.resetPassword(resetEmail || email, resetCode, newPassword);
      setNotice("Password updated. Sign in with your new password.");
      resetFlow();
      onModeChange("signin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-bg" aria-hidden="true" />
      <button className="auth-back" onClick={onBack}>
        <ArrowLeft size={16} /> Back to home
      </button>
      <div className="auth-shell">
        <div className="auth-visual">
          <Logo />
          <div className="auth-scene-wrap">
            <Scene3D variant="mini" className="auth-scene" />
          </div>
          <h1>
            You take the room.
            <br />
            <span className="grad-text">We do the analysis.</span>
          </h1>
          <p>
            Sign in to turn a business's numbers into a boardroom-ready growth plan, a live 3D dashboard, and a
            client-winning conversation.
          </p>
          <ul className="auth-points">
            <li><CheckCircle2 size={16} /> Loss-making products found after full costs</li>
            <li><CheckCircle2 size={16} /> KPI truths, cash flow, DSCR, and break-even</li>
            <li><CheckCircle2 size={16} /> Boardroom script for the CEO, CFO, CMO, and COO</li>
            <li><Lock size={16} /> Business records encrypted at rest</li>
          </ul>
          {meta && (
            <div className="auth-meta">
              <ShieldCheck size={14} />
              Senior analyst engine on.
            </div>
          )}
        </div>

        <motion.form
          className="auth-card glass"
          onSubmit={view === "forgot" ? sendCode : view === "reset" ? doReset : submit}
          initial={{ opacity: 0, y: 24, rotateY: -4 }}
          animate={{ opacity: 1, y: 0, rotateY: 0 }}
          transition={{ duration: 0.6 }}
        >
          {view === "auth" && (
            <>
              <div className="auth-tabs">
                <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => onModeChange("signup")}>
                  Create account
                </button>
                <button type="button" className={mode === "signin" ? "active" : ""} onClick={() => onModeChange("signin")}>
                  Sign in
                </button>
              </div>
              <h2>{mode === "signup" ? "Start your growth desk" : "Welcome back"}</h2>
              <p className="auth-card-sub">
                {mode === "signup"
                  ? "Create your account and private workspace. Your full review unlock price is shown before payment."
                  : "Sign in to your businesses, reports, and outbound desk."}
              </p>
            </>
          )}
          {view === "forgot" && (
            <>
              <h2>Reset your password</h2>
              <p className="auth-card-sub">Enter your account email. We will send a 6-digit code.</p>
            </>
          )}
          {view === "reset" && (
            <>
              <h2>Enter your code</h2>
              <p className="auth-card-sub">Type the 6-digit code and your new password.</p>
            </>
          )}

          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {notice && <div className="alert" style={{ background: "rgba(255,159,26,.1)", border: "1px solid rgba(255,159,26,.3)", color: "#ffe2c6" }}>{notice}</div>}

          {view === "auth" && mode === "signup" && (
            <label className="field">
              <span>Your name</span>
              <div className="input-icon">
                <UserIcon size={16} />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rafi Ahmed"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={70}
                />
              </div>
            </label>
          )}

          {(view === "auth" || view === "forgot") && (
            <label className="field">
              <span>Email</span>
              <div className="input-icon">
                <Mail size={16} />
                <input
                  type="email"
                  value={view === "forgot" ? resetEmail : email}
                  onChange={(e) => (view === "forgot" ? setResetEmail(e.target.value) : setEmail(e.target.value))}
                  placeholder="you@yourfirm.com"
                  autoComplete="email"
                  required
                />
              </div>
            </label>
          )}

          {view === "reset" && (
            <>
              <label className="field">
                <span>Email</span>
                <div className="input-icon">
                  <Mail size={16} />
                  <input type="email" value={resetEmail || email} readOnly />
                </div>
              </label>
              <label className="field">
                <span>6-digit code</span>
                <div className="input-icon">
                  <KeyRound size={16} />
                  <input
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    inputMode="numeric"
                    required
                  />
                </div>
              </label>
              <label className="field">
                <span>New password</span>
                <div className="input-icon">
                  <Lock size={16} />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters, with a number"
                    required
                    minLength={8}
                  />
                </div>
              </label>
            </>
          )}

          {view === "auth" && (
            <label className="field">
              <span>Password</span>
              <div className="input-icon">
                <Lock size={16} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signup" ? "At least 8 characters, with a number" : "Your password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  required
                  minLength={mode === "signup" ? 8 : 1}
                />
              </div>
            </label>
          )}

          <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={busy}>
            {busy ? (
              <Spinner label="Please wait…" />
            ) : view === "forgot" ? (
              <>Send code <ArrowRight size={17} /></>
            ) : view === "reset" ? (
              <>Reset password <ArrowRight size={17} /></>
            ) : (
              <>
                {mode === "signup" ? "Create my account" : "Sign in"} <ArrowRight size={17} />
              </>
            )}
          </button>

          {view === "auth" && mode === "signin" && (
            <p className="auth-switch">
              <button type="button" onClick={() => { setResetEmail(email); setView("forgot"); setError(""); setNotice(""); }}>
                Forgot password?
              </button>
            </p>
          )}

          {view !== "auth" && (
            <p className="auth-switch">
              <button type="button" onClick={resetFlow}>Back to sign in</button>
            </p>
          )}

          {view === "auth" && (
            <p className="auth-switch">
              {mode === "signup" ? (
                <>
                  Already have an account?{" "}
                  <button type="button" onClick={() => onModeChange("signin")}>Sign in</button>
                </>
              ) : (
                <>
                  New to Busyness?{" "}
                  <button type="button" onClick={() => onModeChange("signup")}>Create an account</button>
                </>
              )}
            </p>
          )}
          <p className="auth-legal">
            By continuing, you agree to the <a href="/terms">Terms of Service</a> and the <a href="/privacy">Privacy Policy</a>. Reports are decision support, not audited accounts.
          </p>
        </motion.form>
      </div>
    </div>
  );
}
