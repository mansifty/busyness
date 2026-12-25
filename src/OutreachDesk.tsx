import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  Copy,
  Mail,
  PhoneCall,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import type { MetaResponse, OutreachPayload, Prospect, ProspectStatus, Sector } from "../shared/types";
import { SECTORS } from "../shared/types";
import { api, copyText } from "./api";
import { Spinner } from "./ui";

const STATUS_LABELS: Record<ProspectStatus, string> = {
  new: "New",
  script_ready: "Script ready",
  calling: "Calling",
  called: "Called",
  follow_up: "Follow up",
  meeting_booked: "Meeting booked",
  not_interested: "Not interested",
};

const STATUS_ORDER: ProspectStatus[] = [
  "script_ready",
  "calling",
  "called",
  "follow_up",
  "meeting_booked",
  "not_interested",
];

const emptyForm = {
  company: "",
  contactName: "",
  role: "",
  phone: "",
  email: "",
  website: "",
  sector: SECTORS[0] as Sector,
  notes: "",
};

export function OutreachDesk({
  meta,
  onToast,
}: {
  meta: MetaResponse | null;
  onToast: (message: string) => void;
}) {
  const [payload, setPayload] = useState<OutreachPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ ...emptyForm });
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [callTarget, setCallTarget] = useState<Prospect | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [copied, setCopied] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setPayload(await api.outreach());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the outbound desk.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const prospects = payload?.prospects ?? [];
  const selected = useMemo(() => prospects.find((p) => p.id === selectedId) ?? null, [prospects, selectedId]);
  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const p of prospects) out[p.status] = (out[p.status] ?? 0) + 1;
    return out;
  }, [prospects]);

  const connected = Boolean(payload?.outboundReady ?? meta?.outboundReady);

  function replaceProspect(updated: Prospect) {
    setPayload((prev) => {
      if (!prev) return prev;
      const exists = prev.prospects.some((p) => p.id === updated.id);
      return {
        ...prev,
        prospects: exists
          ? prev.prospects.map((p) => (p.id === updated.id ? updated : p))
          : [updated, ...prev.prospects],
      };
    });
  }

  async function addProspect(event: FormEvent) {
    event.preventDefault();
    setError("");
    setAdding(true);
    try {
      const result = await api.addProspect(form);
      replaceProspect(result.prospect);
      setForm({ ...emptyForm });
      setSelectedId(result.prospect.id);
      setShowAdd(false);
      onToast(`Call brief ready for ${result.prospect.company}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the prospect.");
    } finally {
      setAdding(false);
    }
  }

  async function updateStatus(prospect: Prospect, status: ProspectStatus) {
    setBusyId(prospect.id);
    try {
      const result = await api.updateProspect(prospect.id, { status });
      replaceProspect(result.prospect);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not update status.");
    } finally {
      setBusyId(null);
    }
  }

  async function regen(prospect: Prospect) {
    setBusyId(prospect.id);
    try {
      const result = await api.regenScript(prospect.id);
      replaceProspect(result.prospect);
      onToast("Call brief refreshed.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not refresh the script.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(prospect: Prospect) {
    if (!window.confirm(`Remove ${prospect.company} from the outbound desk?`)) return;
    setBusyId(prospect.id);
    try {
      await api.deleteProspect(prospect.id);
      setPayload((prev) => (prev ? { ...prev, prospects: prev.prospects.filter((p) => p.id !== prospect.id) } : prev));
      if (selectedId === prospect.id) setSelectedId(null);
      onToast("Prospect removed.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not remove the prospect.");
    } finally {
      setBusyId(null);
    }
  }

  async function placeCall() {
    if (!callTarget || !confirmed) return;
    setBusyId(callTarget.id);
    try {
      const result = await api.callProspect(callTarget.id, true);
      replaceProspect(result.prospect);
      setCallTarget(null);
      setConfirmed(false);
      onToast("Call queued. The AI assistant will disclose itself and respect opt-outs.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "The call could not be placed.");
    } finally {
      setBusyId(null);
    }
  }

  async function sync(prospect: Prospect) {
    setBusyId(prospect.id);
    try {
      const result = await api.syncCall(prospect.id);
      replaceProspect(result.prospect);
      onToast(result.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not sync the call.");
    } finally {
      setBusyId(null);
    }
  }

  async function copyScript(prospect: Prospect) {
    const ok = await copyText(prospect.brief.scriptText);
    setCopied(ok);
    onToast(ok ? "Call script copied." : "Could not copy the script.");
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="outreach">
      <div className="page-head">
        <div>
          <span className="section-kicker"><Sparkles size={13} /> Client Engine</span>
          <h1>Outbound Desk</h1>
          <p>Give Busyness a target. Get a sharp call brief, then call from one place. You stay the hero. The agent does the prep.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd((v) => !v)}>
          <Plus size={16} /> Add prospect
        </button>
      </div>

      <div className={`banner ${connected ? "banner-good" : "banner-warn"}`}>
        {connected ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
        <div>
          <strong>{connected ? "Bland AI calling is connected." : "Call scripts are live. Real calling is off."}</strong>
          <span>
            {connected
              ? "You approve each single call. The assistant opens with an AI disclosure and stops on any opt-out request."
              : "Add BLAND_API_KEY to .env.local to place real calls. You can still build scripts, copy them, and track outcomes now."}
          </span>
        </div>
      </div>

      <div className="outreach-stats">
        <div><span>Prospects</span><strong>{prospects.length}</strong></div>
        <div><span>Scripts ready</span><strong>{(counts.script_ready ?? 0) + (counts.calling ?? 0) + (counts.called ?? 0) + (counts.follow_up ?? 0) + (counts.meeting_booked ?? 0)}</strong></div>
        <div><span>Meetings booked</span><strong>{counts.meeting_booked ?? 0}</strong></div>
        <div><span>Calls placed</span><strong>{(counts.calling ?? 0) + (counts.called ?? 0)}</strong></div>
      </div>

      <div className="compliance-note">
        <ShieldCheck size={15} />
        <span>
          Only add business contacts you may lawfully call. Follow local rules for calling hours, do-not-call lists,
          recording, and AI disclosure. Never use this desk for spam or bulk unsolicited calls.
        </span>
      </div>

      <AnimatePresence>
        {showAdd && (
          <motion.form
            className="form-card glass outreach-form"
            onSubmit={addProspect}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="form-card-head">
              <h2><Building2 size={19} /> Add a prospect</h2>
              <button type="button" className="icon-btn" onClick={() => setShowAdd(false)} aria-label="Close form"><X size={16} /></button>
            </div>
            <div className="form-grid three">
              <label className="field"><span>Company *</span><input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="e.g. Meghna Foods" required maxLength={100} /></label>
              <label className="field"><span>Contact name</span><input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} placeholder="e.g. Farhana Rahman" maxLength={80} /></label>
              <label className="field"><span>Role</span><input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Founder / CFO / Head of Growth" maxLength={80} /></label>
              <label className="field"><span>Phone * <em>with country code</em></span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+8801XXXXXXXXX" required maxLength={30} /></label>
              <label className="field"><span>Email</span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="contact@company.com" maxLength={254} /></label>
              <label className="field"><span>Website</span><input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://company.com" maxLength={300} /></label>
              <label className="field">
                <span>Sector</span>
                <select value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value as Sector })}>
                  {SECTORS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
              <label className="field span-2"><span>Notes for the agent <em>optional</em></span><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Recent launch, hiring, expansion, or a public clue worth mentioning." maxLength={600} /></label>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={adding}>
                {adding ? <Spinner label="Building call brief…" /> : <><Sparkles size={16} /> Build call brief</>}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-box"><Spinner label="Loading outbound desk…" /></div>
      ) : prospects.length === 0 ? (
        <div className="empty-box glass">
          <PhoneCall size={34} />
          <h3>No prospects yet.</h3>
          <p>Add a company you want to win. Busyness writes the opener, discovery questions, objection handling, and close. It never hides that it is an AI assistant.</p>
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Add your first prospect</button>
        </div>
      ) : (
        <div className="prospect-grid">
          {prospects.map((p) => (
            <motion.div layout key={p.id} className="prospect-card glass">
              <div className="prospect-top">
                <div>
                  <span className="prospect-company">{p.company}</span>
                  <span className="prospect-contact"><UserRound size={13} /> {p.contactName || "Business leader"}{p.role ? ` · ${p.role}` : ""}</span>
                </div>
                <span className={`pill status-${p.status}`}>{STATUS_LABELS[p.status]}</span>
              </div>
              <div className="prospect-info">
                <span><PhoneCall size={13} /> {p.phone}</span>
                {p.email && <span><Mail size={13} /> {p.email}</span>}
                <span>{p.sector}</span>
              </div>
              {p.callId && (
                <div className="call-line">
                  Call status: <strong>{p.callStatus || "queued"}</strong>
                </div>
              )}
              <div className="prospect-actions">
                <button className="btn btn-primary btn-sm" onClick={() => setSelectedId(p.id)}>
                  View call brief
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => regen(p)} disabled={busyId === p.id}>
                  <RefreshCw size={14} className={busyId === p.id ? "spin" : ""} /> Rewrite
                </button>
                {p.callId && (
                  <button className="btn btn-ghost btn-sm" onClick={() => sync(p)} disabled={busyId === p.id}>
                    Sync call
                  </button>
                )}
                <button
                  className="btn btn-ghost btn-sm btn-call"
                  onClick={() => { setCallTarget(p); setConfirmed(false); }}
                  disabled={busyId === p.id}
                >
                  <PhoneCall size={14} /> Call with AI
                </button>
                <button className="icon-btn danger" onClick={() => remove(p)} aria-label={`Remove ${p.company}`}><Trash2 size={15} /></button>
              </div>
              <div className="prospect-status-row">
                <label>
                  <span>Move stage</span>
                  <select value={p.status} onChange={(e) => updateStatus(p, e.target.value as ProspectStatus)} disabled={busyId === p.id}>
                    {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                  </select>
                </label>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {selected && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedId(null)}>
            <motion.div className="modal modal-wide glass" initial={{ opacity: 0, y: 28, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.98 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <div>
                  <span className="section-kicker">Call brief · {selected.phone}</span>
                  <h2>{selected.company}</h2>
                  <p>{selected.contactName || "Business leader"}{selected.role ? ` · ${selected.role}` : ""} · {selected.sector}</p>
                </div>
                <button className="icon-btn" onClick={() => setSelectedId(null)} aria-label="Close call brief"><X size={18} /></button>
              </div>
              <div className="script-sections">
                <div className="script-block opener"><span>Opener</span><p>{selected.brief.opener}</p></div>
                <div className="script-block"><span>Why now</span><p>{selected.brief.whyNow}</p></div>
                <div className="script-block"><span>Discovery questions</span><ol>{selected.brief.discoveryQuestions.map((q) => <li key={q}>{q}</li>)}</ol></div>
                <div className="script-block"><span>Value hook</span><p>{selected.brief.valueHook}</p></div>
                <div className="script-block">
                  <span>Objection handling</span>
                  {selected.brief.objectionHandling.map((o) => (
                    <div className="objection" key={o.objection}><strong>“{o.objection}”</strong><p>{o.response}</p></div>
                  ))}
                </div>
                <div className="script-block"><span>Close</span><p>{selected.brief.close}</p></div>
                <div className="script-block"><span>Voicemail</span><p>{selected.brief.voicemail}</p></div>
                <div className="script-block compliance"><span>Compliance guardrail</span><p>{selected.brief.complianceLine}</p></div>
              </div>
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => copyScript(selected)}>{copied ? <CheckCircle2 size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy full script"}</button>
                <button className="btn btn-ghost" onClick={() => regen(selected)} disabled={busyId === selected.id}><RefreshCw size={15} /> Rewrite with AI</button>
                <button className="btn btn-primary" onClick={() => { setCallTarget(selected); setConfirmed(false); }}><PhoneCall size={16} /> Call with AI</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {callTarget && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCallTarget(null)}>
            <motion.div className="modal glass" initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <div>
                  <span className="section-kicker">Confirm one outbound call</span>
                  <h2>{callTarget.company}</h2>
                  <p>+{callTarget.phone.replace(/^\+/, "")} · {callTarget.contactName || "Business leader"}</p>
                </div>
                <button className="icon-btn" onClick={() => setCallTarget(null)} aria-label="Close"><X size={18} /></button>
              </div>
              {!connected ? (
                <div className="banner banner-warn">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>Live calling is not connected.</strong>
                    <span>Add BLAND_API_KEY to .env.local, restart the server, and this button will place the call. You can still copy the script and call from your phone.</span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="call-disclosure">
                    <p><strong>The AI assistant will:</strong></p>
                    <ul>
                      <li>Say it is an AI assistant calling on your behalf in the first sentence.</li>
                      <li>Use the call brief for {callTarget.company}, with a 4-minute target.</li>
                      <li>Stop and mark the contact as opted out if they ask.</li>
                      <li>Make no guaranteed results claims or invented facts.</li>
                    </ul>
                  </div>
                  <label className="checkbox-row">
                    <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                    <span>I confirm this is a lawful business contact, the local time is reasonable, and I approve this single AI-disclosed call.</span>
                  </label>
                  <div className="modal-actions">
                    <button className="btn btn-ghost" onClick={() => setCallTarget(null)}>Cancel</button>
                    <button className="btn btn-primary" onClick={placeCall} disabled={!confirmed || busyId === callTarget.id}>
                      {busyId === callTarget.id ? <Spinner label="Placing call…" /> : <><PhoneCall size={16} /> Place AI call</>}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
