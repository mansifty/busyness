import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Lock,
  MessageCircle,
  Presentation,
  TrendingUp,
} from "lucide-react";
import type { MetaResponse, SharedReport } from "../shared/types";
import { formatMoney, formatMultiple, formatPct } from "../shared/calc";
import { api } from "./api";
import { Boardroom } from "./Boardroom";
import { Scene3D } from "./Scene3D";
import { Logo, Spinner, whatsappMeetingLink } from "./ui";

export function SharePage({ token, meta }: { token: string; meta: MetaResponse | null }) {
  const [data, setData] = useState<SharedReport | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showBoardroom, setShowBoardroom] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .publicReport(token)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "This report link is not valid.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="share-loading">
        <Scene3D variant="boardroom" className="share-loading-scene" />
        <div className="share-loading-content"><Logo /><Spinner label="Opening your growth teardown…" /></div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="share-error">
        <div className="glass panel-card">
          <Logo />
          <h1>This report link is not available.</h1>
          <p>{error || "Ask your growth partner for a fresh link."}</p>
        </div>
      </div>
    );
  }

  const { business, metrics: m, report, advisorName, meetingLink } = data;
  const currency = business.currencyCode;
  const money = (n: number) => formatMoney(n, currency);
  const compact = (n: number) => formatMoney(n, currency, true);
  const mk = m.marketing;
  const brief = report.executiveBrief;
  const loss = m.products.filter((p) => p.netProfit < -0.005);
  const mr = report.marketResearch;
  const sa = report.stakeholderAlignment;
  const waUser = (meta?.advisorWhatsapp || "mansifff").replace(/^@/, "");
  const whatsappHref = whatsappMeetingLink(
    waUser,
    meta?.advisorWhatsappPhone || "",
    `Hi @${waUser}, I read the Busyness report for ${business.name}. Please send me a meeting link for the 15-minute review.`,
  );

  return (
    <div className="share-page">
      <header className="share-nav">
        <Logo />
        <span className="share-by">Prepared by <strong>{advisorName}</strong></span>
        {meetingLink ? (
          <a className="btn btn-primary btn-sm" href={meetingLink} target="_blank" rel="noreferrer">
            <CalendarClock size={15} /> Book the review
          </a>
        ) : (
          <span className="pill pill-soft">Private client view</span>
        )}
      </header>

      <section className="share-hero">
        <div className="share-hero-bg" aria-hidden="true" />
        <Scene3D variant="mini" className="share-hero-scene" />
        <motion.div className="share-hero-copy" initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65 }}>
          <span className="section-kicker">Growth teardown · {business.sector}</span>
          <h1>{business.name}</h1>
          <p className="share-location">{business.country} · Updated {new Date(business.updatedAt).toLocaleDateString()}</p>
          <p className="share-lead">{report.executiveSummary}</p>
          <div className="share-actions">
            <button className="btn btn-primary btn-lg" onClick={() => setShowBoardroom(true)}>
              <Presentation size={18} /> Open Boardroom Mode
            </button>
            {meetingLink && (
              <a className="btn btn-ghost btn-lg" href={meetingLink} target="_blank" rel="noreferrer">
                Book the 15-minute review <ExternalLink size={16} />
              </a>
            )}
            <a className="btn btn-ghost btn-lg" href={whatsappHref} target="_blank" rel="noreferrer">
              <MessageCircle size={16} /> Ask for a meeting link on WhatsApp @{waUser}
            </a>
          </div>
        </motion.div>
      </section>

      <main className="share-body">
        <div className="kpi-grid">
          <div className="kpi-card glass"><span className="kpi-label">Revenue</span><strong className="kpi-value">{compact(m.totalRevenue)}</strong><span className="kpi-sub">Gross margin {formatPct(m.grossMarginPct)}</span></div>
          <div className={`kpi-card glass ${m.netProfit < 0 ? "kpi-bad" : ""}`}><span className="kpi-label">Net profit after tax</span><strong className="kpi-value">{compact(m.netProfit)}</strong><span className="kpi-sub">{formatPct(m.netMarginPct)} net margin</span></div>
          <div className={`kpi-card glass ${m.freeCashFlow < 0 ? "kpi-bad" : ""}`}><span className="kpi-label">Free cash flow</span><strong className="kpi-value">{compact(m.freeCashFlow)}</strong><span className="kpi-sub">After debt principal</span></div>
          <div className="kpi-card glass"><span className="kpi-label">Cash runway</span><strong className="kpi-value">{m.cashRunwayLabel}</strong><span className="kpi-sub">Health score {m.healthScore}/100 · {m.healthLabel}</span></div>
        </div>

        <div className="kpi-grid five">
          <div className="kpi-card glass"><span className="kpi-label">EBITDA</span><strong className="kpi-value small">{money(m.ebitda)}</strong></div>
          <div className="kpi-card glass"><span className="kpi-label">Break-even revenue</span><strong className="kpi-value small">{m.breakEvenRevenue === null ? "—" : money(m.breakEvenRevenue)}</strong></div>
          <div className="kpi-card glass"><span className="kpi-label">Marketing MER</span><strong className="kpi-value small">{formatMultiple(mk.mer)}</strong></div>
          <div className="kpi-card glass"><span className="kpi-label">CAC</span><strong className="kpi-value small">{mk.cac === null ? "—" : money(mk.cac)}</strong></div>
          <div className="kpi-card glass"><span className="kpi-label">DSCR</span><strong className="kpi-value small">{formatMultiple(m.debtServiceCoverage)}</strong></div>
        </div>

        <section className="share-section">
          <span className="section-kicker">What we found</span>
          <h2>The headline findings.</h2>
          <div className="xray-grid">
            {report.criticalFindings.slice(0, 3).map((f) => (
              <div className={`xray-card glass sev-${f.severity}`} key={f.title}>
                <span className={`pill sev-pill ${f.severity === "good" ? "good" : f.severity === "warning" ? "warning" : "critical"}`}>{f.severity === "good" ? "Strength" : f.severity === "warning" ? "Watch" : "Fix now"}</span>
                <h3>{f.title}</h3>
                <p>{f.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="share-section">
          <span className="section-kicker">Product truth</span>
          <h2>Which offers make money after all costs.</h2>
          <div className="table-card glass">
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr><th>Product</th><th className="num">Revenue</th><th className="num">Gross margin</th><th className="num">Fully loaded profit</th><th className="num">Margin</th><th>Verdict</th></tr></thead>
                <tbody>
                  {[...m.products].sort((a, b) => a.netProfit - b.netProfit).map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.name}</strong><span className="td-sub">{p.unitsSold.toLocaleString()} units × {money(p.unitPrice)}</span></td>
                      <td className="num">{money(p.revenue)}</td>
                      <td className="num">{formatPct(p.grossMarginPct)}</td>
                      <td className={`num ${p.netProfit < 0 ? "neg" : "pos"}`}><strong>{money(p.netProfit)}</strong></td>
                      <td className="num">{formatPct(p.netMarginPct)}</td>
                      <td><span className={`pill sev-pill ${p.status === "healthy" ? "good" : p.status === "thin" ? "warning" : "critical"}`}>{p.status === "healthy" ? "Healthy" : p.status === "thin" ? "Watch" : "Loses money"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="tiny-note">Fully loaded profit is before tax. Overhead, marketing, depreciation, and interest are allocated by revenue share.</p>
          </div>
        </section>

        {sa && (
          <section className="share-section">
            <span className="section-kicker">Stakeholder and support</span>
            <h2>What {sa.primaryStakeholder} needs.</h2>
            <div className="positioning-card glass">
              <div className="positioning-icon"><CheckCircle2 size={24} /></div>
              <div>
                <p><strong>Mission:</strong> {sa.mission || "Not provided"}</p>
                {sa.goals.length > 0 && <p><strong>Goals:</strong> {sa.goals.join("; ")}</p>}
                {sa.requirements.length > 0 && <p><strong>Requirements:</strong> {sa.requirements.join("; ")}</p>}
                {sa.constraints.length > 0 && <p><strong>Constraints:</strong> {sa.constraints.join("; ")}</p>}
              </div>
            </div>
          </section>
        )}

        {mr && (
          <section className="share-section">
            <span className="section-kicker">Market research</span>
            <h2>How this business compares with the market.</h2>
            <div className="priority-grid">
              {mr.comparisons.map((c) => (
                <div className={`priority-card glass ${c.status === "below" ? "sev-critical" : c.status === "above" ? "sev-good" : "sev-warning"}`} key={c.metric}>
                  <div className="priority-top"><span>{c.metric}</span><em>{c.status === "within" ? "Inside" : c.status === "unknown" ? (c.companyNumber !== null && c.benchmarkLow === null && c.benchmarkHigh === null ? "No benchmark" : "No data") : c.status}</em></div>
                  <div className="capital-row-top"><span>Company</span><strong>{c.companyValue}</strong></div>
                  <div className="capital-row-top"><span>Benchmark</span><strong>{c.benchmarkRange}</strong></div>
                  <div className="priority-impact"><TrendingUp size={14} /> {c.description}</div>
                </div>
              ))}
            </div>
            {mr.competitors.length > 0 && (
              <div className="xray-grid two-col" style={{ marginTop: 14 }}>
                {mr.competitors.map((c) => (
                  <div className="xray-card glass" key={`${c.name}-${c.url}`}>
                    <span className="pill sev-pill warning">{c.scanned ? "Public page checked" : "Not checked"}</span>
                    <h3>{c.name}</h3>
                    <p>{c.summary}</p>
                  </div>
                ))}
              </div>
            )}
            <p className="tiny-note">
              Sources: {mr.sources.map((s) => s.name).join("; ")}. {mr.limitations[0]}
            </p>
          </section>
        )}

        <section className="share-section">
          <span className="section-kicker">What other analysts miss</span>
          <h2>X-Ray Signals.</h2>
          <div className="xray-grid two-col">
            {report.deepSignals.slice(0, 4).map((s) => (
              <div className={`xray-card glass sev-${s.severity}`} key={s.title}>
                <span className={`pill sev-pill ${s.severity === "critical" ? "critical" : s.severity === "warning" ? "warning" : s.severity === "opportunity" ? "opportunity" : "good"}`}>{s.severity}</span>
                <h3>{s.title}</h3>
                <strong>{s.headline}</strong>
                <p>{s.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="share-section">
          <span className="section-kicker">The plan</span>
          <h2>What to fix first.</h2>
          <div className="priority-grid">
            {report.actionPlan.slice(0, 4).map((a, i) => (
              <div className="priority-card glass" key={a.title}>
                <div className="priority-top"><span>{String(i + 1).padStart(2, "0")}</span><em>{a.horizon}</em></div>
                <h3>{a.title}</h3>
                <p>{a.detail}</p>
                <div className="priority-impact"><TrendingUp size={14} /> {a.expectedImpact}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="share-section">
          <span className="section-kicker">Marketing engine</span>
          <h2>{report.marketingPlan.positioning}</h2>
          <div className="positioning-card glass">
            <div className="positioning-icon"><TrendingUp size={24} /></div>
            <div>
              <p><strong>Budget move:</strong> {report.marketingPlan.budgetRecommendation}</p>
              <div className="share-channel-row">
                {report.marketingPlan.channels.slice(0, 4).map((c) => (
                  <div key={c.name}><span>{c.name}</span><strong>{c.budgetSharePct}%</strong></div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="share-section">
          <span className="section-kicker">What leadership should approve</span>
          <h2>What to acquire next.</h2>
          <div className="acquire-grid">
            {brief.whatToAcquire.map((a, i) => (
              <div className="acquire-card glass" key={a.item}>
                <span className="acquire-num">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{a.item}</h3>
                  <p>{a.why}</p>
                  <div className="acquire-meta"><span>{a.budget}</span><span>Owner: {a.owner}</span></div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="share-cta glass">
          <div>
            <span className="section-kicker"><CheckCircle2 size={13} /> Next step</span>
            <h2>{brief.meetingGoal}</h2>
            <p>{brief.closeLine}</p>
          </div>
          {meetingLink ? (
            <a className="btn btn-primary btn-lg" href={meetingLink} target="_blank" rel="noreferrer">
              Book the 15-minute review <ArrowRight size={17} />
            </a>
          ) : (
            <span className="pill pill-soft">Reply to the email to book your review</span>
          )}
          <a className="btn btn-primary btn-lg" href={whatsappHref} target="_blank" rel="noreferrer">
            <MessageCircle size={17} /> Ask for a meeting link on WhatsApp @{waUser}
          </a>
        </section>

        {loss.length > 0 && (
          <p className="tiny-note share-foot-note">
            <AlertTriangle size={13} /> This review is decision support based on the numbers provided. It is not an audit.
          </p>
        )}
      </main>

      <footer className="landing-footer">
        <Logo compact />
        <p>Prepared by {advisorName} with Busyness.</p>
        <span><Lock size={12} /> Private client link. Figures are estimates for decision support, not audited accounts.</span>
      </footer>

      {showBoardroom && (
        <Boardroom
          businessName={business.name}
          currency={currency}
          metrics={m}
          report={report}
          advisorName={advisorName}
          meetingLink={meetingLink}
          whatsappUsername={meta?.advisorWhatsapp}
          whatsappPhone={meta?.advisorWhatsappPhone}
          onClose={() => setShowBoardroom(false)}
        />
      )}
    </div>
  );
}
