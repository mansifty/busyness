import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Crown, KeyRound, RefreshCw, ShieldCheck, Users } from "lucide-react";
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
          <p>Only Mahir Ahmed (iftymahirahmed@gmail.com) can view and change memberships.</p>
        </div>
        <div className="page-head-actions">
          <button className="btn btn-ghost" onClick={load} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-card glass">
        <div className="card-head">
          <div>
            <span className="section-kicker"><Users size={13} /> Clients</span>
            <h3>{clients.length} business{clients.length === 1 ? "" : "es"} across all owners</h3>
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
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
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
                  <td>
                    <button className="btn btn-primary btn-sm" onClick={() => openGrant(c)}>
                      <KeyRound size={14} /> Grant membership
                    </button>
                  </td>
                </tr>
              ))}
              {clients.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 24 }}>No clients yet.</td>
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
