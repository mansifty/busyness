import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  Database,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Mic,
  MicOff,
  Mail,
  Megaphone,
  Pencil,
  Plus,
  Presentation,
  SendHorizontal,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import type {
  BusinessDetail,
  BusinessSummary,
  ChatMessage,
  EmailResult,
  MetaResponse,
  User,
} from "../shared/types";
import { api } from "./api";
import { AdminPanel } from "./AdminPanel";
import { Boardroom } from "./Boardroom";
import { Logo, Spinner } from "./ui";
import {
  DataRoomTab,
  LabTab,
  MarketingTab,
  OverviewTab,
  ProjectsTab,
  ReportTab,
} from "./Tabs";

type Tab = "overview" | "report" | "marketing" | "lab" | "projects" | "data" | "admin";

const NAV: { id: Tab; label: string; icon: typeof LayoutDashboard; group: "work" | "win" }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, group: "work" },
  { id: "report", label: "X-Ray Report", icon: FileText, group: "work" },
  { id: "marketing", label: "Marketing Plan", icon: Megaphone, group: "work" },
  { id: "lab", label: "Rescue Lab", icon: SlidersHorizontal, group: "work" },
  { id: "data", label: "Data Room", icon: Database, group: "work" },
  { id: "projects", label: "Proof Vault", icon: FolderKanban, group: "win" },
];

const SUGGESTIONS = [
  "Which product loses money?",
  "What should I ask the CEO to approve?",
  "How do I fix marketing?",
  "Is the business safe on cash?",
  "What KPIs should I track?",
];

export function Dashboard({
  user,
  meta,
  businesses,
  detail,
  emailStatus,
  onSelectBusiness,
  onNewBusiness,
  onEdit,
  onDelete,
  onSignOut,
  onDetailChange,
  onEmailStatus,
  onDeleteAccount,
  adminEmail,
}: {
  user: User;
  meta: MetaResponse | null;
  businesses: BusinessSummary[];
  detail: BusinessDetail;
  emailStatus: EmailResult | null;
  onSelectBusiness: (id: string) => void;
  onNewBusiness: () => void;
  onEdit: () => void;
  onDelete: (id: string) => Promise<void>;
  onSignOut: () => void;
  onDetailChange: (detail: BusinessDetail) => void;
  onEmailStatus: (status: EmailResult) => void;
  onDeleteAccount: (password: string) => Promise<void>;
  adminEmail?: string | null;
}) {
  const [tab, setTab] = useState<Tab>(() => (adminEmail && user.email.toLowerCase() === adminEmail.toLowerCase()) ? "admin" : "overview");
  const [showBoardroom, setShowBoardroom] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState("");
  const toastTimer = useRef<number | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [accountDeleteOpen, setAccountDeleteOpen] = useState(false);
  const [accountDeletePassword, setAccountDeletePassword] = useState("");
  const [accountDeleteError, setAccountDeleteError] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [chatError, setChatError] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const businessId = detail.business.id;
  const isAdmin = !!adminEmail && user.email.toLowerCase() === adminEmail.toLowerCase();

  function toast(message: string) {
    setToastMessage(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(""), 3600);
  }

  useEffect(() => {
    setChatError("");
    setMessages([]);
    let cancelled = false;
    api
      .chatHistory(businessId)
      .then((res) => {
        if (!cancelled) setMessages(res.messages);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  useEffect(() => {
    if (chatOpen) chatEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages, chatOpen, chatLoading]);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  async function reanalyze() {
    if (busy) return;
    setBusy("analysis");
    try {
      const updated = await api.analyze(businessId);
      onDetailChange(updated);
      toast("Analysis refreshed with the latest numbers.");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not refresh the analysis.");
    } finally {
      setBusy(null);
    }
  }

  async function sendReport() {
    if (busy) return;
    setBusy("email");
    try {
      const res = await api.sendReport(businessId);
      onEmailStatus(res.emailStatus);
      toast(res.emailStatus.status === "sent" ? "Report email sent." : res.emailStatus.message);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not send the report email.");
    } finally {
      setBusy(null);
    }
  }

  async function confirmDelete() {
    setBusy("delete");
    try {
      await onDelete(businessId);
      setDeleteOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not delete the business.");
    } finally {
      setBusy(null);
    }
  }

  async function changeShareLink(action: "revoke" | "regenerate") {
    if (busy) return;
    setBusy("share-link");
    try {
      const res =
        action === "revoke" ? await api.revokeShareLink(businessId) : await api.regenerateShareLink(businessId);
      onDetailChange({ ...detail, shareUrl: res.shareUrl ?? undefined });
      toast(
        action === "revoke"
          ? "Client link revoked. The old link no longer works."
          : "New client link created.",
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not change the client link.");
    } finally {
      setBusy(null);
    }
  }

  async function syncSheet() {
    if (busy) return;
    setBusy("sheet");
    try {
      const res = await api.syncGoogleSheet();
      toast(res.message);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not sync to Google Sheet.");
    } finally {
      setBusy(null);
    }
  }

  async function confirmAccountDelete() {
    if (busy) return;
    setAccountDeleteError("");
    setBusy("account-delete");
    try {
      await onDeleteAccount(accountDeletePassword);
    } catch (err) {
      setAccountDeleteError(err instanceof Error ? err.message : "Could not delete the account.");
      setBusy(null);
    }
  }

  async function ask(question: string) {
    const q = question.trim();
    if (!q || chatLoading) return;
    setChatOpen(true);
    setChatError("");
    setChatInput("");
    const temp: ChatMessage = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: q,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, temp]);
    setChatLoading(true);
    try {
      const res = await api.chat(businessId, q);
      setMessages((prev) => [...prev.filter((m) => m.id !== temp.id), res.question, res.answer]);
      if (voiceMode) {
        const synth = window.speechSynthesis;
        if (synth) {
          const utter = new SpeechSynthesisUtterance(res.answer.content);
          const voices = synth.getVoices();
          const maya = voices.find((v) => /maya/i.test(v.name)) || voices.find((v) => /female|woman|samantha|victoria|karen/i.test(v.name) && v.lang.startsWith("en"));
          if (maya) utter.voice = maya;
          utter.rate = 0.95;
          utter.pitch = 1.05;
          synth.cancel();
          synth.speak(utter);
        }
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== temp.id));
      setChatInput(q);
      setChatError(err instanceof Error ? err.message : "Busyness could not answer. Try again.");
    } finally {
      setChatLoading(false);
    }
  }

  function startListening() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setChatError("Voice input is not supported in this browser. Use Chrome or Edge.");
      return;
    }
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (e: any) => {
      const transcript = e.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) ask(transcript);
    };
    rec.onerror = () => {
      setListening(false);
      setChatError("Could not hear you. Try again.");
    };
    rec.onend = () => setListening(false);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }

  function openBoardroom() {
    setShowBoardroom(true);
  }

  async function toggleAutoRenew(enabled: boolean) {
    if (busy) return;
    setBusy("auto-renew");
    try {
      const res = await api.setAutoRenew(businessId, enabled);
      onDetailChange({ ...detail, access: res.access });
      toast(
        enabled
          ? "Auto-renew request is on. Access continues after each confirmed payment."
          : "Auto-renew request is off. Access ends after the paid period.",
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not change auto-renew.");
    } finally {
      setBusy(null);
    }
  }

  const workNav = NAV.filter((n) => n.group === "work");
  const winNav = NAV.filter((n) => n.group === "win");
  const engineLabel = "Senior analyst engine";
  const mobileTabs = useMemo(() => NAV.map((n) => n.id), []);

  const NavButton = ({ item }: { item: (typeof NAV)[number] }) => (
    <button
      className={`side-link ${tab === item.id ? "active" : ""}`}
      onClick={() => setTab(item.id)}
      type="button"
    >
      <item.icon size={17} />
      <span>{item.label}</span>
      
    </button>
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <Logo />
        </div>
        <div className="sidebar-business">
          <div className="business-avatar">{detail.business.name.slice(0, 1).toUpperCase()}</div>
          <div>
            <strong>{detail.business.name}</strong>
            <span>{detail.business.sector}</span>
          </div>
        </div>
        <nav className="side-nav" aria-label="Workspace">
          <span className="side-label">Workspace</span>
          {workNav.map((item) => <NavButton key={item.id} item={item} />)}
          <span className="side-label">Win clients</span>
          <button className="side-link side-highlight" type="button" onClick={openBoardroom}>
            <Presentation size={17} />
            <span>Boardroom Mode</span>
            <em className="nav-new">LIVE</em>
          </button>
          {winNav.map((item) => <NavButton key={item.id} item={item} />)}
          {isAdmin && (
            <>
              <span className="side-label">Admin</span>
              <button className={`side-link ${tab === "admin" ? "active" : ""}`} onClick={() => setTab("admin")} type="button">
                <ShieldCheck size={17} />
                <span>Admin panel</span>
                <em className="nav-new">ADMIN</em>
              </button>
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-secure"><ShieldCheck size={14} /> AES-256 encrypted · owner-scoped</div>
          <div className="sidebar-user">
            <div className="user-avatar">{(user.name || user.email).slice(0, 1).toUpperCase()}</div>
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
            <button className="icon-btn" onClick={onSignOut} title="Sign out" aria-label="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-mobile-logo"><Logo compact /></div>
          <div className="topbar-left">
            <div className="biz-switcher">
              <Building2 size={15} />
              <select
                value={businessId}
                onChange={(e) => onSelectBusiness(e.target.value)}
                aria-label="Switch business"
              >
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <ChevronDown size={14} />
            </div>
            <button className="btn btn-ghost btn-sm" onClick={onNewBusiness}><Plus size={15} /> New business</button>
          </div>
          <div className="topbar-right">
            <span className="pill source-pill rules" title="Senior analyst engine">
              <Zap size={13} /> {engineLabel}
            </span>
            <button className="btn btn-ghost btn-sm topbar-edit" onClick={onEdit}><Pencil size={14} /> Edit data</button>
            <button className="btn btn-primary btn-sm" onClick={openBoardroom}><Presentation size={15} /> Boardroom</button>
          </div>
        </header>

        <div className="mobile-tabs" role="tablist" aria-label="Workspace sections">
          {NAV.map((n) => (
            <button key={n.id} className={tab === n.id ? "active" : ""} onClick={() => setTab(n.id)}>
              <n.icon size={15} /> {n.label}
            </button>
          ))}
          {isAdmin && (
            <button className={tab === "admin" ? "active" : ""} onClick={() => setTab("admin")}>
              <ShieldCheck size={15} /> Admin
            </button>
          )}
          <button onClick={openBoardroom}><Presentation size={15} /> Boardroom</button>
        </div>

        <main className="content">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${businessId}-${tab}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              {tab === "overview" && (
                <OverviewTab
                  detail={detail}
                  onOpenBoardroom={openBoardroom}
                  onTab={(next) => setTab(next as Tab)}
                  onOpenChat={() => setChatOpen(true)}
                />
              )}
              {tab === "report" && (
                <ReportTab detail={detail} onOpenBoardroom={openBoardroom} onReanalyze={reanalyze} busy={busy === "analysis"} />
              )}
              {tab === "marketing" && <MarketingTab detail={detail} onOpenBoardroom={openBoardroom} />}
              {tab === "lab" && <LabTab detail={detail} />}
              {tab === "projects" && <ProjectsTab onToast={toast} />}
              {tab === "admin" && isAdmin && <AdminPanel onToast={toast} />}
              {tab === "data" && (
                <DataRoomTab
                  detail={detail}
                  emailStatus={emailStatus}
                  emailReady={Boolean(meta?.emailReady)}
                  busy={busy}
                  onEdit={onEdit}
                  onDelete={() => setDeleteOpen(true)}
                  onSendReport={sendReport}
                  onAutoRenew={toggleAutoRenew}
                  autoRenewBusy={busy === "auto-renew"}
                  onRevokeShareLink={() => changeShareLink("revoke")}
                  onRegenerateShareLink={() => changeShareLink("regenerate")}
                  shareLinkBusy={busy === "share-link"}
                  googleSheetReady={Boolean(meta?.googleSheetReady)}
                  onSyncSheet={syncSheet}
                  sheetBusy={busy === "sheet"}
                  onDeleteAccount={() => {
                    setAccountDeletePassword("");
                    setAccountDeleteError("");
                    setAccountDeleteOpen(true);
                  }}
                  onToast={toast}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {showBoardroom && (
        <Boardroom
          businessName={detail.business.name}
          currency={detail.input.currency}
          metrics={detail.metrics}
          report={detail.report}
          advisorName={detail.advisorName || user.name}
          meetingLink={detail.input.meetingLink}
          whatsappUsername={meta?.advisorWhatsapp}
          whatsappPhone={meta?.advisorWhatsappPhone}
          onClose={() => setShowBoardroom(false)}
        />
      )}

      <div className="chat-root">
        <AnimatePresence>
          {chatOpen && (
            <motion.div
              className="chat-panel glass"
              initial={{ opacity: 0, y: 22, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.97 }}
              transition={{ duration: 0.25 }}
            >
              <div className="chat-head">
                <div className="chat-title">
                  <span className="chat-avatar"><Sparkles size={16} /></span>
                  <div>
                    <strong>Ask Busyness</strong>
                    <span>{detail.business.name} · {engineLabel}</span>
                  </div>
                </div>
                <button className="icon-btn" onClick={() => setChatOpen(false)} aria-label="Close chat"><X size={17} /></button>
              </div>
              <div className="chat-messages">
                {messages.length === 0 && (
                  <div className="chat-intro">
                    <p>
                      I have read the full report for <strong>{detail.business.name}</strong>. Ask me anything a CEO
                      would ask. I will answer with your numbers, not guesses.
                    </p>
                    <div className="chat-suggestions">
                      {SUGGESTIONS.slice(0, 4).map((s) => (
                        <button key={s} onClick={() => ask(s)}>{s}</button>
                      ))}
                    </div>
                  </div>
                )}
                {messages.map((msg) => (
                  <div key={msg.id} className={`chat-bubble ${msg.role}`}>
                    {msg.content}
                  </div>
                ))}
                {chatLoading && (
                  <div className="chat-bubble assistant typing"><span /><span /><span /></div>
                )}
                {chatError && <div className="alert alert-error">{chatError}</div>}
                <div ref={chatEndRef} />
              </div>
              <form
                className="chat-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  ask(chatInput);
                }}
              >
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask about profit, cash, products, marketing…"
                  maxLength={1200}
                  aria-label="Ask Busyness a question"
                />
                <button
                  type="button"
                  className={`btn btn-ghost btn-icon ${voiceMode ? "on" : ""}`}
                  onClick={() => setVoiceMode((v) => !v)}
                  aria-pressed={voiceMode}
                  aria-label={voiceMode ? "Turn voice mode off" : "Turn voice mode on"}
                  title={voiceMode ? "Voice mode on" : "Voice mode off"}
                >
                  {voiceMode ? <Mic size={17} /> : <MicOff size={17} />}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={startListening}
                  disabled={listening || chatLoading}
                  aria-label="Speak your question"
                  title="Speak your question"
                >
                  <Mic size={17} />
                </button>
                <button className="btn btn-primary btn-icon" type="submit" disabled={chatLoading || !chatInput.trim()} aria-label="Send question">
                  <SendHorizontal size={17} />
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
        <button className="chat-fab" onClick={() => setChatOpen((v) => !v)} type="button">
          {chatOpen ? <X size={19} /> : <Sparkles size={19} />}
          <span>{chatOpen ? "Close" : "Ask Busyness"}</span>
        </button>
      </div>

      <AnimatePresence>
        {deleteOpen && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDeleteOpen(false)}>
            <motion.div className="modal glass" initial={{ opacity: 0, y: 22, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <div>
                  <span className="section-kicker">Delete business</span>
                  <h2>{detail.business.name}</h2>
                  <p>This removes the report, chat history, email logs, and client link. It cannot be undone.</p>
                </div>
                <button className="icon-btn" onClick={() => setDeleteOpen(false)} aria-label="Close"><X size={18} /></button>
              </div>
              <div className="call-disclosure">
                <p><AlertTriangle size={16} /> <strong>This is permanent.</strong></p>
                <p>If you only want to update the numbers, use Edit data instead.</p>
              </div>
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setDeleteOpen(false)}>Keep business</button>
                <button className="btn btn-danger" onClick={confirmDelete} disabled={busy === "delete"}>
                  {busy === "delete" ? <Spinner label="Deleting…" /> : <><Trash2 size={16} /> Delete permanently</>}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {accountDeleteOpen && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setAccountDeleteOpen(false)}>
            <motion.div className="modal glass" initial={{ opacity: 0, y: 22, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <div>
                  <span className="section-kicker">Delete account</span>
                  <h2>{user.email}</h2>
                  <p>This deletes your account and every business, report, chat message, and client link you own. It cannot be undone.</p>
                </div>
                <button className="icon-btn" onClick={() => setAccountDeleteOpen(false)} aria-label="Close"><X size={18} /></button>
              </div>
              <div className="call-disclosure">
                <p><AlertTriangle size={16} /> <strong>This is permanent.</strong></p>
                <p>Enter your password to confirm. If a paid Stripe subscription is active, it is cancelled first.</p>
              </div>
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  className="otp-input"
                  value={accountDeletePassword}
                  onChange={(e) => setAccountDeletePassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Your password"
                />
              </label>
              {accountDeleteError && <div className="alert alert-error" role="alert">{accountDeleteError}</div>}
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setAccountDeleteOpen(false)}>Keep my account</button>
                <button className="btn btn-danger" onClick={confirmAccountDelete} disabled={busy === "account-delete" || !accountDeletePassword}>
                  {busy === "account-delete" ? <Spinner label="Deleting…" /> : <><Trash2 size={16} /> Delete account permanently</>}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toastMessage && (
          <motion.div
            className="toast"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            role="status"
          >
            <Sparkles size={15} /> {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
