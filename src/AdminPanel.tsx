import { useEffect, useState, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Crown, KeyRound, RefreshCw, ShieldCheck, Users, XCircle, Search } from "lucide-react";
import type { AdminClient, BusinessAccess } from "../shared/types";
import { api } from "./api";
import { Logo, Spinner } from "./ui";

export function AdminPanel({ onToast }: { onToast: (m: string) => void }) {
  const [clients, setClients] = useState<AdminClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [grantFor, setGrantFor] = useState<AdminClient | null>(null);
  const [plan, setPlan] = useState<"diagnostic" | "retainer">("diagnostic");
  const [days, setDays] = useState(7);
  const [granting, setGranting] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "paid" | "locked">("all");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await api.adminClients();
      setClients(res.clients);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load clients.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function openGrant(c: AdminClient) {
    setGrantFor(c);
    setPlan(c.accessTier === "retainer" ? "retainer" : "diagnostic");
    setDays(c.accessTier === "retainer" ? 30 : 7);
  }

  async function confirmGrant() {
    if (!grantFor) return;
    setGranting(true);
    try {
      const res = await api.adminGrantMembership(grantFor.id, plan, days);
      onToast(`Membership granted: ${grantFor.name} now has ${plan} access for ${days} days.`);
      setClients((prev) =>
        prev.map((c) =>
          c.id === grantFor.id
            ? { ...c, accessTier: res.access.tier, paid: res.access.paid, planName: res.access.planName, expiresAt: res.access.expiresAt, paidAt: res.access.paidAt }
            : c,
        ),
      );
      setGrantFor(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not grant membership.");
    } finally {
      setGranting(false);
    }
  }

  async function handleRevoke(c: AdminClient) {
    if (!confirm(`Revoke access for ${c.name}? The business will be locked until payment.`)) return;
    setRevoking(c.id);
    try {
      const res = await api.adminRevokeAccess(c.id);
      onToast(`Access revoked for ${c.name}.`);
      setClients((prev) =>
        prev.map((cl) =>
          cl.id === c.id
            ? { ...cl, accessTier: res.access.tier, paid: res.access.paid, planName: res.access.planName, expiresAt: res.access.expiresAt, paidAt: res.access.paidAt }
            : cl,
        ),
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not revoke access.");
    } finally {
      setRevoking(null);
    }
  }

  const stats = useMemo(() => {
    const total = clients.length;
    const paid = clients.filter((c) => c.paid).length;
    const locked = clients.filter((c) => !c.paid).length;
    const owners = new Set(clients.map((c) => c.ownerId)).size;
    const expired = clients.filter((c) => c.paid && c.expiresAt && new Date(c.expiresAt) < new Date()).length;
    const expiringSoon = clients.filter((c) => c.paid && c.expiresAt && new Date(c.expiresAt) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) && new Date(c.expiresAt) >= new Date()).length;
    const newThisWeek = clients.filter((c) => new Date(c.createdAt) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length;
    return { total, paid, locked, owners, expired, expiringSoon, newThisWeek };
  }, [clients]);

  const needsApproval = useMemo(() => {
    return clients.filter((c) => !c.paid || (c.expiresAt && new Date(c.expiresAt) < new Date()));
  }, [clients]);

  const filtered = useMemo(() => {
    let list = clients;
    if (filter === "paid") list = list.filter((c) => c.paid);
    if (filter === "locked") list = list.filter((c) => !c.paid);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.ownerName.toLowerCase().includes(q) ||
          c.ownerEmail.toLowerCase().includes(q) ||
          c.sector.toLowerCase().includes(q),
      );
    }
    return list;
  }, [clients, filter, search]);

  if (loading) {
    return (
      <div className="full-loader-page">
        <Spinner label="Loading admin panel…" />
      </div>
    );
  }

  return (
    <div className="tab-page">
      <div className="page-head">
        <div>
          <span className="section-kicker"><Crown size={13} /> Admin panel</span>
          <h1>All clients</h1>
          <p>Only Mahir Ahmed (iftymahirahmed@gmail.com) can view and change memberships. New sign-ups appear here. Grant or deny access per business.</p>
        </div>
        <div className="page-head-actions">
          <button className="btn btn-ghost" onClick={load} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Platform growth dashboard */}
      <div className="admin-growth-section">
        <div className="page-head" style={{ marginBottom: 12 }}>
          <div>
            <span className="section-kicker"><Crown size={13} /> Platform growth</span>
            <h2>How Busyness is growing</h2>
            <p>Businesses created, memberships granted, and what needs your attention.</p>
          </div>
        </div>
        <div className="admin-stats-grid">
          <div className="stat-card glass">
            <span className="stat-label">New this week</span>
            <strong className="stat-value">{stats.newThisWeek}</strong>
          </div>
          <div className="stat-card glass">
            <span className="stat-label">Expiring soon (7 days)</span>
            <strong className="stat-value">{stats.expiringSoon}</strong>
          </div>
          <div className="stat-card glass">
            <span className="stat-label">Expired memberships</span>
            <strong className="stat-value">{stats.expired}</strong>
          </div>
          <div className="stat-card glass">
            <span className="stat-label">Paid conversion</span>
            <strong className="stat-value">{stats.total > 0 ? Math.round((stats.paid / stats.total) * 100) : 0}%</strong>
          </div>
        </div>
      </div>

      {/* Admin-only insights (not shown to clients) */}
      <div className="admin-insights glass" style={{ marginBottom: 24, padding: 20 }}>
        <div className="card-head" style={{ marginBottom: 12 }}>
          <div>
            <span className="section-kicker"><Crown size={13} /> Admin-only insights</span>
            <h3>What you see that clients do not</h3>
            <p>Diagnosed issues, growth signals, and next steps for Busyness itself.</p>
          </div>
        </div>
        <div className="admin-insights-grid">
          <div className="insight-card">
            <strong>Paying ratio</strong>
            <span>{stats.total > 0 ? Math.round((stats.paid / stats.total) * 100) : 0}% of clients have paid access</span>
          </div>
          <div className="insight-card">
            <strong>Revenue potential</strong>
            <span>{stats.locked} locked businesses × $497 = ${stats.locked * 497} if all convert to Growth Diagnostic</span>
          </div>
          <div className="insight-card">
            <strong>Retention risk</strong>
            <span>{stats.expired} expired + {stats.expiringSoon} expiring soon = {stats.expired + stats.expiringSoon} at risk of churn</span>
          </div>
          <div className="insight-card">
            <strong>Top sector</strong>
            <span>{Object.entries(clients.reduce((acc: Record<string, number>, c) => { acc[c.sector || "Other"] = (acc[c.sector || "Other"] || 0) + 1; return acc; }, {})).sort((a, b) => b[1] - a[1])[0]?.[0] || "N/A"} ({Object.entries(clients.reduce((acc: Record<string, number>, c) => { acc[c.sector || "Other"] = (acc[c.sector || "Other"] || 0) + 1; return acc; }, {})).sort((a, b) => b[1] - a[1])[0]?.[1] || 0} clients)</span>
          </div>
        </div>
        <div className="insight-list" style={{ marginTop: 16 }}>
          <h4>Next steps for Busyness to grow</h4>
          <ul>
            <li>Convert {stats.locked} locked businesses to paid — offer a free 15-min call to show them what the analysis reveals.</li>
            <li>Renew {stats.expiringSoon} expiring memberships before they lapse — send a reminder 3 days before expiry.</li>
            <li>Add real-time web search API key (Brave or Serper) to make market research 10x more powerful.</li>
            <li>Upgrade AI models as new ones release — keep the platform ahead of competitors.</li>
            <li>Build a referral program: give existing clients a discount for bringing new businesses.</li>
          </ul>
        </div>
        <div className="insight-list" style={{ marginTop: 16 }}>
          <h4>AI technology upgrades to stay current</h4>
          <ul>
            <li>Multi-agent orchestration is now live — 6 specialized agents (discovery, financial, market, strategy, validation, orchestrator).</li>
            <li>Web search integration added — searches for current industry data when API keys are configured.</li>
            <li>Next: add streaming AI responses for faster chat experience.</li>
            <li>Next: add voice-based stakeholder interviews using speech-to-text.</li>
            <li>Next: add automated weekly profit reports emailed to clients.</li>
          </ul>
        </div>
      </div>

      {/* Approval queue */}
      {needsApproval.length > 0 && (
        <div className="admin-approval-queue glass" style={{ marginBottom: 24, padding: 20 }}>
          <div className="card-head" style={{ marginBottom: 12 }}>
            <div>
              <span className="section-kicker"><KeyRound size={13} /> Needs approval</span>
              <h3>{needsApproval.length} business{needsApproval.length === 1 ? "" : "es"} need{needsApproval.length === 1 ? "s" : ""} membership</h3>
            </div>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Business</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {needsApproval.slice(0, 10).map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong><span className="td-sub">{c.country} · {c.currency}</span></td>
                    <td><strong>{c.ownerName || "—"}</strong><span className="td-sub">{c.ownerEmail}</span></td>
                    <td><span className={`pill ${c.paid ? "warning" : "warning"}`}>{c.paid ? "Expired" : "Locked"}</span></td>
                    <td>
                      <button className="btn btn-primary btn-sm" onClick={() => openGrant(c)}>
                        <KeyRound size={14} /> Grant
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="admin-stats-grid">
        <div className="stat-card glass">
          <span className="stat-label">Total businesses</span>
          <strong className="stat-value">{stats.total}</strong>
        </div>
        <div className="stat-card glass">
          <span className="stat-label">Paid / active</span>
          <strong className="stat-value">{stats.paid}</strong>
        </div>
        <div className="stat-card glass">
          <span className="stat-label">Locked / pending</span>
          <strong className="stat-value">{stats.locked}</strong>
        </div>
        <div className="stat-card glass">
          <span className="stat-label">Unique owners</span>
          <strong className="stat-value">{stats.owners}</strong>
        </div>
      </div>

      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={15} />
          <input
            type="text"
            placeholder="Search by business, owner, email, or sector…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="admin-filters">
          <button className={`btn btn-sm ${filter === "all" ? "btn-primary" : "btn-ghost"}`} onClick={() => setFilter("all")}>All</button>
          <button className={`btn btn-sm ${filter === "paid" ? "btn-primary" : "btn-ghost"}`} onClick={() => setFilter("paid")}>Paid</button>
          <button className={`btn btn-sm ${filter === "locked" ? "btn-primary" : "btn-ghost"}`} onClick={() => setFilter("locked")}>Locked</button>
        </div>
      </div>

      <div className="table-card glass">
        <div className="card-head">
          <div>
            <span className="section-kicker"><Users size={13} /> Clients</span>
            <h3>{filtered.length} business{filtered.length === 1 ? "" : "es"}</h3>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Business</th>
                <th>Owner</th>
                <th>Sector</th>
                <th>Access</th>
                <th>Expires</th>
                <th>Signed up</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name}</strong>
                    <span className="td-sub">{c.country} · {c.currency}</span>
                  </td>
                  <td>
                    <strong>{c.ownerName || "—"}</strong>
                    <span className="td-sub">{c.ownerEmail}</span>
                  </td>
                  <td>{c.sector}</td>
                  <td>
                    <span className={`pill ${c.paid ? "good" : "warning"}`}>{c.planName}</span>
                  </td>
                  <td>{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : "—"}</td>
                  <td>{new Date(c.createdAt).toLocaleDateString()}</td>
                  <td className="admin-actions-cell">
                    <button className="btn btn-primary btn-sm" onClick={() => openGrant(c)}>
                      <KeyRound size={14} /> Grant
                    </button>
                    {c.paid && (
                      <button
                        className="btn btn-ghost btn-sm admin-revoke-btn"
                        onClick={() => handleRevoke(c)}
                        disabled={revoking === c.id}
                      >
                        {revoking === c.id ? <Spinner label="…" /> : <><XCircle size={14} /> Revoke</>}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: 24 }}>No clients match.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {grantFor && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setGrantFor(null)}>
            <motion.div className="modal glass" initial={{ opacity: 0, y: 22, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <div>
                  <span className="section-kicker">Grant membership</span>
                  <h2>{grantFor.name}</h2>
                  <p>Owner: {grantFor.ownerEmail}. Access starts today for the chosen duration.</p>
                </div>
                <button className="icon-btn" onClick={() => setGrantFor(null)} aria-label="Close">✕</button>
              </div>
              <label className="field">
                <span>Plan</span>
                <select value={plan} onChange={(e) => { const p = e.target.value as "diagnostic" | "retainer"; setPlan(p); setDays(p === "retainer" ? 30 : 7); }}>
                  <option value="diagnostic">Growth Diagnostic (7 days)</option>
                  <option value="retainer">Boardroom Partner (30 days)</option>
                </select>
              </label>
              <label className="field">
                <span>Duration (days, from today)</span>
                <input type="number" min={1} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} />
              </label>
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setGrantFor(null)}>Cancel</button>
                <button className="btn btn-primary" onClick={confirmGrant} disabled={granting}>
                  {granting ? <Spinner label="Granting…" /> : <><CheckCircle2 size={16} /> Grant membership</>}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
