import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Landmark,
  Link,
  Lightbulb,
  Mail,
  Megaphone,
  Pencil,
  PhoneCall,
  RefreshCw,
  Rocket,
  ScanEye,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  Zap,
  FolderKanban,
} from "lucide-react";
import type { AnalysisReport, BusinessDetail, EmailResult, Metrics, ProductMetrics } from "../shared/types";
import { computeMetrics, formatMoney, formatMultiple, formatPct } from "../shared/calc";
import { SAMPLE_PROJECTS, SAMPLE_PROJECT_DISCLAIMER } from "../shared/projects";
import { copyText, downloadExport } from "./api";
import { Scene3D } from "./Scene3D";
import { Logo, ScenarioBadge, Spinner } from "./ui";

const CHART_COLORS = ["#ff9f1a", "#ff7a00", "#ff5a12", "#ffb347", "#ffa13c", "#ff4500"];

function healthClass(score: number): string {
  return score >= 80 ? "strong" : score >= 60 ? "stable" : score >= 40 ? "risk" : "critical";
}

function sevClass(sev: string): string {
  return sev === "critical" || sev === "gross-loss" || sev === "net-loss"
    ? "critical"
    : sev === "warning" || sev === "thin"
      ? "warning"
      : sev === "opportunity"
        ? "opportunity"
        : "good";
}

function HealthRing({ score, size = 112 }: { score: number; size?: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const dash = (Math.min(100, Math.max(0, score)) / 100) * c;
  return (
    <svg className="health-ring" width={size} height={size} viewBox="0 0 110 110" aria-label={`Health score ${score} out of 100`}>
      <defs>
        <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff9f1a" />
          <stop offset="55%" stopColor="#ffb347" />
          <stop offset="100%" stopColor="#ff5a12" />
        </linearGradient>
      </defs>
      <circle cx="55" cy="55" r={r} fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="9" />
      <circle
        cx="55" cy="55" r={r} fill="none" stroke="url(#ringGrad)" strokeWidth="9" strokeLinecap="round"
        strokeDasharray={`${dash} ${c - dash}`} transform="rotate(-90 55 55)"
      />
      <text x="55" y="52" textAnchor="middle" className="ring-number">{score}</text>
      <text x="55" y="69" textAnchor="middle" className="ring-sub">/ 100</text>
    </svg>
  );
}

function ChartTooltip({ active, payload, label, money }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((entry: any) => (
        <span key={entry.dataKey}>
          {entry.name}: {typeof entry.value === "number" ? money(entry.value) : entry.value}
        </span>
      ))}
    </div>
  );
}

/* ---------------------------------- OVERVIEW ---------------------------------- */

export function OverviewTab({
  detail,
  onOpenBoardroom,
  onTab,
  onOpenChat,
}: {
  detail: BusinessDetail;
  onOpenBoardroom: () => void;
  onTab: (tab: string) => void;
  onOpenChat: () => void;
}) {
  const { business, input, metrics: m, report } = detail;
  const money = (n: number) => formatMoney(n, input.currency);
  const compact = (n: number) => formatMoney(n, input.currency, true);
  const loss = m.products.filter((p) => p.netProfit < -0.005);
  const best = [...m.products].sort((a, b) => b.netProfit - a.netProfit)[0];
  const chartData = [...m.products]
    .sort((a, b) => a.netProfit - b.netProfit)
    .map((p) => ({
      name: p.name.length > 17 ? `${p.name.slice(0, 16)}…` : p.name,
      fullName: p.name,
      profit: Math.round(p.netProfit),
      status: p.status,
    }));

  const waterfall = [
    { label: "Revenue", value: m.totalRevenue, kind: "in" },
    { label: "COGS", value: -m.totalCogs, kind: "out" },
    { label: "Gross profit", value: m.grossProfit, kind: "total" },
    { label: "Overheads", value: -m.overheadsTotal, kind: "out" },
    { label: "Marketing", value: -m.marketingSpend, kind: "out" },
    { label: "EBITDA", value: m.ebitda, kind: "total" },
    ...(m.depreciation > 0 ? [{ label: "Depreciation", value: -m.depreciation, kind: "out" as const }] : []),
    ...(m.interest > 0 ? [{ label: "Interest", value: -m.interest, kind: "out" as const }] : []),
    ...(m.tax > 0 ? [{ label: "Tax", value: -m.tax, kind: "out" as const }] : []),
    { label: "Net profit after tax", value: m.netProfit, kind: "final" },
  ];
  const maxBar = Math.max(...waterfall.map((w) => Math.abs(w.value)), 1);

  const capitalRows = [
    { label: "Cost of goods", value: m.totalCogs, color: "#8a6a4f" },
    { label: "Overheads", value: m.overheadsTotal, color: "#ffa13c" },
    { label: "Marketing", value: m.marketingSpend, color: "#ff7a00" },
    { label: "Depreciation + interest + tax", value: m.depreciation + m.interest + m.tax, color: "#ffb347" },
    { label: "Net profit after tax", value: Math.max(0, m.netProfit), color: "#ff9f1a" },
  ];
  const capitalTotal = Math.max(m.totalRevenue, 1);

  const benchmarkCards = (() => {
    const compEvidence = [];
    for (const p of m.products) {
      if (p.netProfit < -0.005 && p.targetPrice) {
        compEvidence.push(`${p.name} targets ${formatMoney(p.targetPrice, input.currency)} vs ${formatMoney(p.unitPrice, input.currency)} today.`);
      } else if (p.netProfit < -0.005) {
        compEvidence.push(`${p.name} loses money after all costs.`);
      }
    }
    return [
      {
        label: "Competitor target price",
        asIs: formatMoney(m.totalRevenue, input.currency),
        target: formatMoney((m.totalRevenue * 1.18) | 0, input.currency),
        gap: formatMoney((m.totalRevenue * 0.18) | 0, input.currency),
        benchmark: { tier: "upper quartile", value: "118% of current" },
        competitorTarget: compEvidence.slice(0, 1).join(" ") || "Set a price target for the weakest product.",
        status: m.netProfit < 0 ? "at-risk" : "behind",
      },
      {
        label: "Break-even revenue",
        asIs: m.breakEvenRevenue === null ? "—" : formatMoney(m.breakEvenRevenue, input.currency),
        target: m.breakEvenRevenue === null ? "—" : formatMoney((m.breakEvenRevenue * 0.85) | 0, input.currency),
        gap: m.breakEvenRevenue === null ? "—" : formatMoney((m.breakEvenRevenue * 0.15) | 0, input.currency),
        benchmark: { tier: "healthy runway", value: "≤85% of today" },
        competitorTarget: "Aim below 85% of today break-even to beat most competitors.",
        status: m.breakEvenRevenue === null || m.breakEvenRevenue > m.totalRevenue * 1.1 ? "at-risk" : "on-track",
      },
      {
        label: "Cash + profit margin",
        asIs: `${formatPct(m.netMarginPct)} net · ${formatPct(m.grossMarginPct)} gross`,
        target: "20% net · 55% gross",
        gap: m.netMarginPct >= 20 && m.grossMarginPct >= 55 ? "On target" : `${Math.max(0, 20 - m.netMarginPct | 0)} pts to net target`,
        benchmark: { tier: "top quartile", value: "55%+ gross" },
        competitorTarget: "Competing businesses in this sector run 55%+ gross and 20% net after tax.",
        status: m.netMarginPct >= 20 ? "on-track" : m.netMarginPct >= 10 ? "behind" : "at-risk",
      },
    ];
  })();
  return (
    <div className="tab-page">
      <div className="page-head">
        <div>
          <span className="section-kicker">Growth command center</span>
          <h1>{business.name}</h1>
          <p>{business.sector} · {business.country} · Analysis updated {new Date(business.updatedAt).toLocaleDateString()}</p>
        </div>
        <div className="page-head-actions">
          <span className={`pill source-pill ${report.source === "ai" ? "ai" : "rules"}`}>
            {report.source === "ai" ? <Sparkles size={13} /> : <Zap size={13} />}
            {report.source === "ai" ? `Senior analyst strategy` : "Senior analyst engine"}
          </span>
          <button className="btn btn-primary" onClick={onOpenBoardroom}><PresentationIcon /> Boardroom Mode</button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card glass">
          <span className="kpi-label">Revenue</span>
          <strong className="kpi-value">{compact(m.totalRevenue)}</strong>
          <span className="kpi-sub">Gross profit {money(m.grossProfit)} · {formatPct(m.grossMarginPct)} margin</span>
          <div className="kpi-glow cyan" />
        </div>
        <div className={`kpi-card glass ${m.netProfit < 0 ? "kpi-bad" : ""}`}>
          <span className="kpi-label">Net profit after tax</span>
          <strong className="kpi-value">{compact(m.netProfit)}</strong>
          <span className="kpi-sub">{formatPct(m.netMarginPct)} net margin · EBITDA {money(m.ebitda)}</span>
          <div className="kpi-glow green" />
        </div>
        <div className={`kpi-card glass ${m.freeCashFlow < 0 ? "kpi-bad" : ""}`}>
          <span className="kpi-label">Free cash flow</span>
          <strong className="kpi-value">{compact(m.freeCashFlow)}</strong>
          <span className="kpi-sub">After {money(m.principalRepaid)} loan principal · +{money(m.depreciation)} depreciation</span>
          <div className="kpi-glow violet" />
        </div>
        <div className={`kpi-card glass ${m.cashRunwayMonths !== null && m.cashRunwayMonths < 3 ? "kpi-bad" : ""}`}>
          <span className="kpi-label">Cash runway</span>
          <strong className="kpi-value">{m.cashRunwayLabel}</strong>
          <span className="kpi-sub">Cash {money(m.cashBalance)} · DSCR {formatMultiple(m.debtServiceCoverage)}</span>
          <div className="kpi-glow pink" />
        </div>
      </div>

      <div className="overview-hero-grid">
        <div className="signal-card glass">
          <Scene3D variant="mini" className="signal-scene" />
          <div className="signal-head">
            <div className="signal-ring-wrap">
              <HealthRing score={m.healthScore} />
              <div className={`pill score-pill score-${healthClass(m.healthScore)}`}>{m.healthLabel}</div>
            </div>
            <div className="signal-copy">
              <span className="section-kicker"><ScanEye size={13} /> Boardroom signal</span>
              <h2>
                {loss.length > 0
                  ? `${loss.length} product${loss.length > 1 ? "s are" : " is"} leaking ${money(Math.abs(loss.reduce((s, p) => s + p.netProfit, 0)))} a month.`
                  : m.netProfit >= 0
                    ? `Profitable, with ${formatPct(m.profitableRevenueSharePct)} of revenue from healthy products.`
                    : `The business loses ${money(Math.abs(m.netProfit))} a month after tax.`}
              </h2>
              <p>{report.executiveSummary}</p>
            </div>
          </div>
          <div className="signal-actions">
            <button className="btn btn-primary" onClick={onOpenBoardroom}><PresentationIcon /> Open Boardroom Mode</button>
            <button className="btn btn-ghost" onClick={() => onTab("report")}>Read full report <ArrowRight size={15} /></button>
            <button className="btn btn-ghost" onClick={onOpenChat}><Sparkles size={15} /> Ask Busyness</button>
          </div>
        </div>

        <div className="waterfall-card glass">
          <div className="card-head">
            <div>
              <span className="section-kicker">Money flow</span>
              <h3>From revenue to real profit</h3>
            </div>
            <span className="pill pill-soft">{money(m.totalRevenue)} in</span>
          </div>
          <div className="waterfall-rows">
            {waterfall.map((row) => {
              const width = Math.max(3, (Math.abs(row.value) / maxBar) * 100);
              return (
                <div className={`wf-row wf-${row.kind}`} key={row.label}>
                  <span className="wf-label">{row.label}</span>
                  <div className="wf-track">
                    <WaterfallBar width={width} negative={row.value < 0} kind={row.kind} />
                  </div>
                  <span className={`wf-value ${row.value < 0 ? "neg" : ""}`}>{money(row.value)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="section-row">
        <div>
          <span className="section-kicker"><BrainIcon /> X-Ray Signals</span>
          <h2>What a normal dashboard will not tell you.</h2>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => onTab("report")}>See all {report.deepSignals.length} signals <ChevronRight size={15} /></button>
      </div>
      <div className="xray-grid">
        {report.deepSignals.slice(0, 3).map((s) => (
          <div className={`xray-card glass sev-${s.severity}`} key={s.title}>
            <span className={`pill sev-pill ${sevClass(s.severity)}`}>{s.severity}</span>
            <h3>{s.title}</h3>
            <strong>{s.headline}</strong>
            <p>{s.detail}</p>
          </div>
        ))}
      </div>

      <div className="overview-chart-grid">
        <div className="chart-card glass">
          <div className="card-head">
            <div>
              <span className="section-kicker">Product economics</span>
              <h3>Fully loaded pre-tax profit by product</h3>
            </div>
            <span className="pill pill-soft">Red = loses money</span>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={chartData} layout="vertical" margin={{ top: 6, right: 24, left: 8, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,190,140,0.12)" horizontal={false} />
                <XAxis type="number" tick={{ fill: "#c9ad95", fontSize: 11 }} tickFormatter={(v) => compact(Number(v))} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={116} tick={{ fill: "#cbd5e1", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip money={money} />} cursor={{ fill: "rgba(255,190,140,0.06)" }} />
                <ReferenceLine x={0} stroke="rgba(226,232,240,0.4)" />
                <Bar dataKey="profit" name="Fully loaded profit" radius={[0, 8, 8, 0]} maxBarSize={24}>
                  {chartData.map((entry) => (
                    <Cell key={entry.fullName} fill={entry.profit < 0 ? "#ff4500" : "#ff9f1a"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="capital-card glass">
          <div className="card-head">
            <div>
              <span className="section-kicker">Capital allocation</span>
              <h3>Where each {money(100)} of revenue goes</h3>
            </div>
          </div>
          <div className="capital-rows">
            {capitalRows.map((row) => (
              <div className="capital-row" key={row.label}>
                <div className="capital-row-top">
                  <span>{row.label}</span>
                  <strong>{money(row.value)} <em>{formatPct((row.value / capitalTotal) * 100)}</em></strong>
                </div>
                <div className="capital-track"><i style={{ width: `${Math.min(100, (row.value / capitalTotal) * 100)}%`, background: row.color }} /></div>
              </div>
            ))}
          </div>
          <div className="finance-mini-grid">
            <div><span>EBITDA</span><strong>{money(m.ebitda)}</strong></div>
            <div><span>EBIT</span><strong>{money(m.ebit)}</strong></div>
            <div><span>Interest cover</span><strong>{formatMultiple(m.interestCoverage)}</strong></div>
            <div><span>Break-even revenue</span><strong>{m.breakEvenRevenue === null ? "—" : money(m.breakEvenRevenue)}</strong></div>
            <div><span>Net debt</span><strong>{money(m.netDebt)}</strong></div>
            <div><span>Revenue growth</span><strong>{formatPct(m.revenueGrowthPct)}</strong></div>
          </div>
        </div>
      </div>

      <div className="table-card glass">
        <div className="card-head">
          <div>
            <span className="section-kicker">Product P&amp;L</span>
            <h3>Every product after all allocated costs</h3>
          </div>
          <span className="pill pill-soft">Before tax · allocated by revenue share</span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th className="num">Revenue</th>
                <th className="num">Gross margin</th>
                <th className="num">Fully loaded profit</th>
                <th className="num">Margin</th>
                <th className="num">Units to cover share</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {[...m.products].sort((a, b) => a.netProfit - b.netProfit).map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <span className="td-sub">{p.unitsSold.toLocaleString()} units × {money(p.unitPrice)}</span>
                  </td>
                  <td className="num">{money(p.revenue)}</td>
                  <td className="num">{formatPct(p.grossMarginPct)}</td>
                  <td className={`num ${p.netProfit < 0 ? "neg" : "pos"}`}><strong>{money(p.netProfit)}</strong></td>
                  <td className="num">{formatPct(p.netMarginPct)}</td>
                  <td className="num">{p.breakEvenUnits === null ? "—" : p.breakEvenUnits.toLocaleString()}</td>
                  <td>
                    <span className={`pill sev-pill ${p.status === "healthy" ? "good" : p.status === "thin" ? "warning" : "critical"}`}>
                      {p.status === "gross-loss" ? "Loses per sale" : p.status === "net-loss" ? "Loses after costs" : p.status === "thin" ? "Thin margin" : "Healthy"}
                    </span>
                    <span className="td-sub">{p.unitsSold === 0 && p.revenue === 0 ? "No sales recorded" : p.status === "healthy" ? "Protect and promote" : p.status === "thin" ? "Protect margin" : `Target price ${p.targetPrice === null ? "—" : money(p.targetPrice)}`}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="section-row">
        <div>
          <span className="section-kicker"><TrendingUp size={13} /> Market & competitor</span>
          <h2>Where you stand next to the market.</h2>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => onTab("report")}>Full competitor plan <ChevronRight size={15} /></button>
      </div>
      <div className="priority-grid">
        {benchmarkCards.map((c) => (
          <div className={`priority-card glass ${c.status === "at-risk" ? "sev-critical" : c.status === "behind" ? "sev-warning" : "sev-good"}`} key={c.label}>
            <div className="priority-top"><span>{c.label}</span><ChevronRight size={12} /></div>
            <div className="capital-row-top"><span>Today</span><strong>{c.asIs}</strong></div>
            <div className="capital-row-top"><span>Target</span><strong>{c.target}</strong></div>
            <div className="capital-row-top"><span>Gap</span><strong>{c.gap}</strong></div>
            <div className="priority-impact"><TrendingUp size={14} /> {c.competitorTarget}</div>
          </div>
        ))}
      </div>

      <div className="priorities-section">
        <div className="section-row">
          <div>
            <span className="section-kicker"><Rocket size={13} /> Your first moves</span>
            <h2>What to do first.</h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => onTab("report")}>Full 30-day plan <ArrowRight size={15} /></button>
        </div>
        <div className="priority-grid">
          {report.actionPlan.slice(0, 3).map((a, i) => (
            <div className="priority-card glass" key={a.title}>
              <div className="priority-top"><span>{String(i + 1).padStart(2, "0")}</span><em>{a.horizon}</em></div>
              <h3>{a.title}</h3>
              <p>{a.detail}</p>
              <div className="priority-impact"><TrendingUp size={14} /> {a.expectedImpact}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PresentationIcon() {
  return <BarChart3 size={16} />;
}
function BrainIcon() {
  return <ScanEye size={13} />;
}
function WaterfallBar({ width, negative, kind }: { width: number; negative: boolean; kind: string }) {
  return (
    <i
      className={`wf-bar ${negative ? "wf-bar-neg" : "wf-bar-pos"} ${kind === "total" || kind === "final" ? "wf-bar-total" : ""}`}
      style={{ width: `${width}%` }}
    />
  );
}

/* ---------------------------------- REPORT ---------------------------------- */

export function ReportTab({
  detail,
  onOpenBoardroom,
  onReanalyze,
  busy,
}: {
  detail: BusinessDetail;
  onOpenBoardroom: () => void;
  onReanalyze: () => void;
  busy: boolean;
}) {
  const { input, metrics: m, report } = detail;
  const money = (n: number) => formatMoney(n, input.currency);
  const sa = report.stakeholderAlignment;
  const mr = report.marketResearch;
  return (
    <div className="tab-page">
      <div className="page-head">
        <div>
          <span className="section-kicker"><FileText size={13} /> Senior analyst memo</span>
          <h1>X-Ray Report</h1>
          <p>The full diagnosis, corrected KPIs, product verdicts, and the 14-day plan. Prepared by the senior analyst engine.</p>
        </div>
        <div className="page-head-actions">
          <button className="btn btn-ghost" onClick={onReanalyze} disabled={busy}>
            {busy ? <Spinner /> : <RefreshCw size={15} />} Re-run analysis
          </button>
          <button className="btn btn-primary" onClick={onOpenBoardroom}><PresentationIcon /> Boardroom Mode</button>
        </div>
      </div>

      <div className="memo-card glass">
        <div className="memo-top">
          <span className="pill pill-soft">Executive memo</span>
          <span>{new Date(report.generatedAt).toLocaleString()}</span>
        </div>
        <p>{report.executiveSummary}</p>
      </div>

      {(sa || mr) && (
        <div className="report-two-col">
          {sa && (
            <div className="glass panel-card">
              <div className="card-head">
                <div>
                  <span className="section-kicker"><Users size={13} /> Stakeholder first</span>
                  <h3>{sa.primaryStakeholder}</h3>
                </div>
              </div>
              <p className="panel-text">{sa.summary}</p>
              <div className="datapoint-list">
                <div><span>Mission</span><strong>{sa.mission || "Not provided"}</strong></div>
                {sa.goals.length > 0 && <div><span>Goals</span><strong>{sa.goals.join("; ")}</strong></div>}
                {sa.requirements.length > 0 && <div><span>Requirements</span><strong>{sa.requirements.join("; ")}</strong></div>}
                {sa.constraints.length > 0 && <div><span>Constraints</span><strong>{sa.constraints.join("; ")}</strong></div>}
                {sa.successMetrics.length > 0 && <div><span>Success metrics</span><strong>{sa.successMetrics.join("; ")}</strong></div>}
              </div>
              <div className="finding-list" style={{ marginTop: 12 }}>
                {sa.supportPlan.slice(0, 5).map((item) => (
                  <div className="finding sev-good" key={item.need}>
                    <CheckCircle2 size={17} />
                    <div>
                      <strong>{item.need} · owner {item.owner}</strong>
                      <p>{item.support} Proof: {item.proof}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {mr && (
            <div className="glass panel-card">
              <div className="card-head">
                <div>
                  <span className="section-kicker"><TrendingUp size={13} /> Market research</span>
                  <h3>{mr.sector} comparison</h3>
                </div>
              </div>
              <p className="panel-text">{mr.positioning}</p>
              <div className="datapoint-list">
                {mr.comparisons.map((c) => (
                  <div key={c.metric}>
                    <span>{c.metric}</span>
                    <strong>
                      {c.companyValue} vs {c.benchmarkRange} · {" "}
                      <em className={c.status === "below" ? "neg" : c.status === "above" ? "pos" : ""}>
                        {c.status === "above" ? "above range" : c.status === "below" ? "below range" : c.status === "within" ? "inside range" : c.companyNumber !== null && c.benchmarkLow === null && c.benchmarkHigh === null ? "no reliable public benchmark" : "not measured"}
                      </em>
                    </strong>
                  </div>
                ))}
                <div><span>Growth context</span><strong>{mr.growth.note}</strong></div>
              </div>
              {mr.comparisons.map((c) => (
                <p className="tiny-note" key={`${c.metric}-note`}>{c.metric}: {c.description}</p>
              ))}
              {mr.competitors.length > 0 && (
                <div className="datapoint-list" style={{ marginTop: 10 }}>
                  {mr.competitors.map((c) => (
                    <div key={`${c.name}-${c.url}`}>
                      <span>{c.scanned ? "Competitor public page" : "Competitor not checked"}</span>
                      <strong>{c.name}: {c.summary}</strong>
                    </div>
                  ))}
                </div>
              )}
              {mr.webSearchResults && mr.webSearchResults.length > 0 && (
                <div className="datapoint-list" style={{ marginTop: 10 }}>
                  <div><span>Live web search</span><strong>{mr.webSearchSource === "fallback" ? "Fetched from industry data pages" : `Searched via ${mr.webSearchSource}`}</strong></div>
                  {mr.webSearchResults.slice(0, 4).map((r, i) => (
                    <div key={i}>
                      <span>{r.title.slice(0, 60)}</span>
                      <strong>{r.snippet.slice(0, 150)}</strong>
                    </div>
                  ))}
                </div>
              )}
              <p className="tiny-note">Sources: {mr.sources.map((s) => s.name).join("; ")}.</p>
              {mr.limitations.slice(0, 2).map((lim) => (
                <p className="tiny-note" key={lim}>{lim}</p>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="section-row">
        <div>
          <span className="section-kicker"><ScanEye size={13} /> X-Ray Signals</span>
          <h2>Hidden patterns that change the decision.</h2>
        </div>
      </div>
      <div className="xray-grid two-col">
        {report.deepSignals.map((s) => (
          <div className={`xray-card glass sev-${s.severity}`} key={s.title}>
            <span className={`pill sev-pill ${sevClass(s.severity)}`}>{s.severity}</span>
            <h3>{s.title}</h3>
            <strong>{s.headline}</strong>
            <p>{s.detail}</p>
          </div>
        ))}
      </div>

      <div className="section-row">
        <div>
          <span className="section-kicker">Product verdicts</span>
          <h2>What to do with each offer.</h2>
        </div>
      </div>
      <div className="verdict-grid">
        {report.productVerdicts.map((v) => {
          const p: ProductMetrics | undefined = m.products.find((x) => x.id === v.productId);
          return (
            <div className={`verdict-card glass sev-${v.severity}`} key={v.productId}>
              <div className="verdict-head">
                <h3>{v.name}</h3>
                <span className={`pill sev-pill ${v.severity === "good" ? "good" : v.severity === "warning" ? "warning" : "critical"}`}>
                  {v.severity === "good" ? "Healthy" : v.severity === "warning" ? "Watch" : "Fix now"}
                </span>
              </div>
              <div className="verdict-numbers">
                <div><span>Fully loaded profit</span><strong className={(p?.netProfit ?? 0) < 0 ? "neg" : "pos"}>{p ? money(p.netProfit) : "—"}</strong></div>
                <div><span>Margin</span><strong>{p ? formatPct(p.netMarginPct) : "—"}</strong></div>
                <div><span>Target price</span><strong>{p?.targetPrice ? money(p.targetPrice) : "—"}</strong></div>
              </div>
              <p>{v.verdict}</p>
              <div className="verdict-action"><strong>Action:</strong> {v.action}</div>
            </div>
          );
        })}
      </div>

      <div className="section-row">
        <div>
          <span className="section-kicker">KPI truths</span>
          <h2>The right formulas, with this month's numbers.</h2>
        </div>
      </div>
      <div className="kpi-truth-grid">
        {report.kpiCorrections.map((k) => (
          <div className="truth-card glass" key={k.kpi}>
            <span className="truth-kpi">{k.kpi}</span>
            <strong>{k.headline}</strong>
            <code>{k.formula}</code>
            <p>{k.note}</p>
          </div>
        ))}
      </div>

      <div className="report-two-col">
        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker">Critical findings</span><h3>What needs attention</h3></div></div>
          <div className="finding-list">
            {report.criticalFindings.map((f) => (
              <div className={`finding sev-${f.severity}`} key={f.title}>
                {f.severity === "critical" ? <AlertTriangle size={17} /> : f.severity === "warning" ? <AlertTriangle size={17} /> : <CheckCircle2 size={17} />}
                <div>
                  <strong>{f.title}</strong>
                  <p>{f.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker">Data gaps</span><h3>What this review cannot see yet</h3></div></div>
          <ul className="gap-list">
            {report.dataGaps.map((g) => <li key={g}>{g}</li>)}
          </ul>
        </div>
      </div>

      <div className="section-row">
        <div>
          <span className="section-kicker">Action plan</span>
          <h2>Today, this week, this month, next 90 days.</h2>
        </div>
      </div>
      <div className="timeline">
        {report.actionPlan.map((a, i) => (
          <div className="timeline-item glass" key={`${a.horizon}-${a.title}`}>
            <div className="timeline-dot">{i + 1}</div>
            <div className="timeline-body">
              <span className="timeline-horizon">{a.horizon}</span>
              <h3>{a.title}</h3>
              <p>{a.detail}</p>
              <div className="priority-impact"><TrendingUp size={14} /> {a.expectedImpact}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="glass panel-card boardroom-cta-card">
        <div>
          <span className="section-kicker"><Lightbulb size={13} /> Your turn in the room</span>
          <h3>You have the analysis. Now lead the meeting.</h3>
          <p>Boardroom Mode gives you the opening line, leader-by-leader talk track, what to acquire, and the close.</p>
        </div>
        <button className="btn btn-primary btn-lg" onClick={onOpenBoardroom}>Open Boardroom Mode <ArrowRight size={17} /></button>
      </div>
    </div>
  );
}

/* ---------------------------------- MARKETING ---------------------------------- */

export function MarketingTab({ detail, onOpenBoardroom }: { detail: BusinessDetail; onOpenBoardroom: () => void }) {
  const { input, metrics: m, report } = detail;
  const money = (n: number) => formatMoney(n, input.currency);
  const mk = m.marketing;
  const plan = report.marketingPlan;
  const funnel = [
    { label: "Website visitors / sessions", value: mk.visitors, color: "#ff9f1a" },
    { label: "Leads", value: mk.leads, color: "#ffb347" },
    { label: "New customers", value: mk.newCustomers, color: "#ff5a12" },
  ];
  const maxFunnel = Math.max(...funnel.map((f) => f.value), 1);
  const pieData = m.products.map((p, i) => ({ name: p.name, value: Math.round(p.revenue), color: CHART_COLORS[i % CHART_COLORS.length] }));

  return (
    <div className="tab-page">
      <div className="page-head">
        <div>
          <span className="section-kicker"><Megaphone size={13} /> Growth engine</span>
          <h1>Marketing Plan</h1>
          <p>A plan built on your real margins, budget, and customer economics. No agency fluff.</p>
        </div>
        <button className="btn btn-primary" onClick={onOpenBoardroom}><PresentationIcon /> Present this plan</button>
      </div>

      <div className="kpi-grid five">
        <div className="kpi-card glass"><span className="kpi-label">MER</span><strong className="kpi-value">{formatMultiple(mk.mer)}</strong><span className="kpi-sub">Revenue ÷ marketing spend. Not ROAS.</span></div>
        <div className="kpi-card glass"><span className="kpi-label">CAC</span><strong className="kpi-value">{mk.cac === null ? "—" : money(mk.cac)}</strong><span className="kpi-sub">First-order gross profit {mk.estimatedGrossProfitPerNewCustomer === null ? "—" : money(mk.estimatedGrossProfitPerNewCustomer)}</span></div>
        <div className="kpi-card glass"><span className="kpi-label">AOV</span><strong className="kpi-value">{money(mk.aov)}</strong><span className="kpi-sub">Revenue ÷ {mk.orders.toLocaleString()} orders</span></div>
        <div className="kpi-card glass"><span className="kpi-label">Conversion</span><strong className="kpi-value">{formatPct(mk.conversionRatePct)}</strong><span className="kpi-sub">Orders ÷ visitors</span></div>
        <div className="kpi-card glass"><span className="kpi-label">Marketing % of revenue</span><strong className="kpi-value">{formatPct(mk.pctOfRevenue)}</strong><span className="kpi-sub">Spend {money(mk.spend)} · Lead conversion {formatPct(mk.leadConversionPct)}</span></div>
      </div>

      <div className="marketing-grid">
        <div className="funnel-card glass">
          <div className="card-head"><div><span className="section-kicker">Funnel</span><h3>Where buyers come from and drop off</h3></div></div>
          <div className="funnel">
            {funnel.map((f, i) => (
              <div className="funnel-row" key={f.label}>
                <div className="funnel-row-top">
                  <span>{f.label}</span>
                  <strong>{f.value.toLocaleString()}</strong>
                </div>
                <div className="funnel-track">
                  <i style={{ width: `${Math.max(3, (f.value / maxFunnel) * 100)}%`, background: f.color }} />
                </div>
                {i < funnel.length - 1 && (
                  <span className="funnel-conv">
                    → {f.label === "Website visitors / sessions" ? `${formatPct(mk.leadConversionPct)} of leads become customers` : `${formatPct(mk.conversionRatePct)} of visitors order`}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="funnel-foot">
            <div><span>Returning customers</span><strong>{mk.returningCustomers.toLocaleString()}</strong></div>
            <div><span>New customers</span><strong>{mk.newCustomers.toLocaleString()}</strong></div>
            <div><span>Orders</span><strong>{mk.orders.toLocaleString()}</strong></div>
          </div>
          <p className="tiny-note">
            {input.marketing.orders === 0 ? "Orders were not given, so total units sold were used as orders. Add real order counts for a cleaner funnel." : "Conversion uses orders ÷ visitors. Sessions are better than unique visitors when available."}
          </p>
        </div>

        <div className="mix-card glass">
          <div className="card-head"><div><span className="section-kicker">Revenue mix</span><h3>Which offer funds the engine</h3></div></div>
          <div className="mix-chart-wrap">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={90} paddingAngle={3} stroke="none">
                  {pieData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip content={<ChartTooltip money={money} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="mix-center"><span>Revenue</span><strong>{formatMoney(m.totalRevenue, input.currency, true)}</strong></div>
          </div>
          <div className="mix-legend">
            {pieData.map((p) => (
              <div key={p.name}><i style={{ background: p.color }} /><span>{p.name}</span><strong>{formatPct((p.value / Math.max(1, m.totalRevenue)) * 100)}</strong></div>
            ))}
          </div>
        </div>
      </div>

      <div className="positioning-card glass">
        <div className="positioning-icon"><Target size={24} /></div>
        <div>
          <span className="section-kicker">Positioning</span>
          <h3>{plan.positioning}</h3>
          <p><strong>Budget move:</strong> {plan.budgetRecommendation}</p>
        </div>
      </div>

      <div className="section-row">
        <div><span className="section-kicker">Channel plan</span><h2>Where the budget and effort go.</h2></div>
        <span className="pill pill-soft">Shares total 100% of marketing effort</span>
      </div>
      <div className="channel-grid">
        {plan.channels.map((ch, i) => (
          <div className="channel-card glass" key={ch.name}>
            <div className="channel-top"><span className="channel-num">{String(i + 1).padStart(2, "0")}</span><strong>{ch.budgetSharePct}%</strong></div>
            <h3>{ch.name}</h3>
            <div className="channel-bar"><i style={{ width: `${ch.budgetSharePct}%`, background: CHART_COLORS[i % CHART_COLORS.length] }} /></div>
            <p>{ch.why}</p>
            <div className="channel-action"><strong>First action:</strong> {ch.firstAction}</div>
          </div>
        ))}
      </div>

      <div className="section-row">
        <div><span className="section-kicker">Campaigns</span><h2>Three campaigns to run first.</h2></div>
      </div>
      <div className="campaign-grid">
        {plan.campaigns.map((c, i) => (
          <div className="campaign-card glass" key={c.name}>
            <span className="pill pill-soft">Campaign {i + 1}</span>
            <h3>{c.name}</h3>
            <dl>
              <div><dt>Audience</dt><dd>{c.audience}</dd></div>
              <div><dt>Message</dt><dd>{c.message}</dd></div>
              <div><dt>Judge it on</dt><dd>{c.metric}</dd></div>
            </dl>
          </div>
        ))}
      </div>

      <div className="glass panel-card">
        <div className="card-head"><div><span className="section-kicker">Measurement</span><h3>How to judge the plan in 14 days</h3></div></div>
        <div className="measure-grid">
          {plan.measurement.map((x) => (
            <div className="measure-item" key={x}><CheckCircle2 size={16} /><span>{x}</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- LAB ---------------------------------- */

export function LabTab({ detail }: { detail: BusinessDetail }) {
  const { input, metrics: m } = detail;
  const [price, setPrice] = useState(0);
  const [cost, setCost] = useState(0);
  const [volume, setVolume] = useState(0);
  const [marketing, setMarketing] = useState(0);
  const money = (n: number) => formatMoney(n, input.currency);
  const compact = (n: number) => formatMoney(n, input.currency, true);

  const sim = useMemo(() => {
    const scenario = {
      ...input,
      products: input.products.map((p) => ({
        ...p,
        unitPrice: Math.max(0, p.unitPrice * (1 + price / 100)),
        unitCost: Math.max(0, p.unitCost * (1 + cost / 100)),
        unitsSold: Math.max(0, p.unitsSold * (1 + volume / 100)),
      })),
      marketing: {
        ...input.marketing,
        monthlySpend: Math.max(0, input.marketing.monthlySpend * (1 + marketing / 100)),
      },
    };
    return computeMetrics(scenario);
  }, [input, price, cost, volume, marketing]);

  const changed = price !== 0 || cost !== 0 || volume !== 0 || marketing !== 0;
  const reset = () => { setPrice(0); setCost(0); setVolume(0); setMarketing(0); };

  const KPI_ROWS: { label: string; current: number; next: number; fmt: (n: number, compact?: boolean) => string }[] = [
    { label: "Revenue", current: m.totalRevenue, next: sim.totalRevenue, fmt: money },
    { label: "EBITDA", current: m.ebitda, next: sim.ebitda, fmt: money },
    { label: "Net profit after tax", current: m.netProfit, next: sim.netProfit, fmt: money },
    { label: "Free cash flow", current: m.freeCashFlow, next: sim.freeCashFlow, fmt: money },
    { label: "Break-even revenue", current: m.breakEvenRevenue ?? 0, next: sim.breakEvenRevenue ?? 0, fmt: money },
  ];
  const chartData = [
    { name: "EBITDA", current: Math.round(m.ebitda), scenario: Math.round(sim.ebitda) },
    { name: "Net profit", current: Math.round(m.netProfit), scenario: Math.round(sim.netProfit) },
    { name: "Free cash flow", current: Math.round(m.freeCashFlow), scenario: Math.round(sim.freeCashFlow) },
  ];

  return (
    <div className="tab-page">
      <div className="page-head">
        <div>
          <span className="section-kicker"><SlidersIcon /> Rescue Lab</span>
          <h1>Test the fix before you promise it.</h1>
          <p>Move price, cost, volume, and marketing. See what happens to profit, cash, break-even, and health score. Nothing is saved.</p>
        </div>
        <button className="btn btn-ghost" onClick={reset} disabled={!changed}>Reset scenario</button>
      </div>

      <div className="lab-grid">
        <div className="lab-controls glass">
          <div className="card-head"><div><span className="section-kicker">Sliders</span><h3>Change the levers</h3></div></div>
          <LabSlider label="Price change" value={price} setValue={setPrice} min={-30} max={50} hint="Applied to every product. Assumes volume stays as set below." />
          <LabSlider label="Unit cost change" value={cost} setValue={setCost} min={-30} max={30} hint="Supplier, packaging, delivery, and fees." />
          <LabSlider label="Unit volume change" value={volume} setValue={setVolume} min={-30} max={50} hint="Demand response to price and marketing." />
          <LabSlider label="Marketing spend change" value={marketing} setValue={setMarketing} min={-50} max={100} hint="Total monthly marketing budget." />
          <div className="lab-quick">
            <span>Quick tests:</span>
            <button onClick={() => { reset(); setPrice(5); }}>Price +5%</button>
            <button onClick={() => { reset(); setCost(5); }}>Costs +5%</button>
            <button onClick={() => { reset(); setMarketing(-25); }}>Cut ads 25%</button>
            <button onClick={() => { reset(); setPrice(8); setVolume(-5); }}>Price +8%, volume −5%</button>
          </div>
          <p className="tiny-note">This is a simple what-if model, not a forecast. Price changes can change demand, and competitors can react. Test small before you commit.</p>
        </div>

        <div className="lab-results">
          <div className="lab-delta-row">
            <div className={`lab-delta glass ${sim.netProfit - m.netProfit >= 0 ? "delta-good" : "delta-bad"}`}>
              <span>Net profit change</span>
              <strong>{sim.netProfit - m.netProfit >= 0 ? "+" : ""}{money(sim.netProfit - m.netProfit)}</strong>
              <em>{formatPct(m.netProfit !== 0 ? ((sim.netProfit - m.netProfit) / Math.abs(m.netProfit)) * 100 : 0)} vs today</em>
            </div>
            <div className={`lab-delta glass ${sim.healthScore - m.healthScore >= 0 ? "delta-good" : "delta-bad"}`}>
              <span>Health score</span>
              <strong>{sim.healthScore} <small>from {m.healthScore}</small></strong>
              <em>{sim.healthLabel}</em>
            </div>
            <div className="lab-delta glass">
              <span>Fully loaded losers</span>
              <strong>{sim.products.filter((p) => p.netProfit < -0.005).length} <small>from {m.products.filter((p) => p.netProfit < -0.005).length}</small></strong>
              <em>Products losing money</em>
            </div>
          </div>

          <div className="lab-table glass">
            <table className="data-table compact-table">
              <thead><tr><th>Metric</th><th className="num">Today</th><th className="num">Scenario</th><th className="num">Change</th></tr></thead>
              <tbody>
                {KPI_ROWS.map((row) => {
                  const delta = row.next - row.current;
                  return (
                    <tr key={row.label}>
                      <td><strong>{row.label}</strong></td>
                      <td className="num">{row.fmt(row.current)}</td>
                      <td className="num"><strong>{row.fmt(row.next)}</strong></td>
                      <td className={`num ${delta < 0 ? "neg" : "pos"}`}>{delta > 0 ? "+" : ""}{row.fmt(delta)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="chart-card glass">
            <div className="card-head"><div><span className="section-kicker">Before vs after</span><h3>Profit and cash impact</h3></div></div>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,190,140,0.12)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "#c9ad95", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#c9ad95", fontSize: 11 }} tickFormatter={(v) => compact(Number(v))} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip money={money} />} cursor={{ fill: "rgba(255,190,140,0.06)" }} />
                  <ReferenceLine y={0} stroke="rgba(226,232,240,0.35)" />
                  <Bar dataKey="current" name="Today" fill="#8a6a4f" radius={[6, 6, 0, 0]} maxBarSize={38} />
                  <Bar dataKey="scenario" name="Scenario" fill="#ff9f1a" radius={[6, 6, 0, 0]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SlidersIcon() {
  return <TrendingUp size={13} />;
}

function LabSlider({
  label,
  value,
  setValue,
  min,
  max,
  hint,
}: {
  label: string;
  value: number;
  setValue: (n: number) => void;
  min: number;
  max: number;
  hint: string;
}) {
  return (
    <div className="lab-slider">
      <div className="lab-slider-top">
        <label>{label}</label>
        <div className="lab-slider-num">
          <button type="button" onClick={() => setValue(Math.max(min, value - 1))} aria-label={`Decrease ${label}`}>−</button>
          <span className={value === 0 ? "" : value > 0 ? "pos" : "neg"}>{value > 0 ? "+" : ""}{value}%</span>
          <button type="button" onClick={() => setValue(Math.min(max, value + 1))} aria-label={`Increase ${label}`}>+</button>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
        style={{ ["--pct" as any]: `${((value - min) / (max - min)) * 100}%` }}
      />
      <div className="lab-range-labels"><span>{min}%</span><span>{hint}</span><span>+{max}%</span></div>
    </div>
  );
}

/* ---------------------------------- PROJECTS ---------------------------------- */

export function ProjectsTab({ onToast }: { onToast: (message: string) => void }) {
  async function copyProject(index: number) {
    const p = SAMPLE_PROJECTS[index];
    const text = `${p.title} (${p.sector}, ${p.location}) — Illustrative project\n\nSituation: ${p.situation}\n\nWhat we found: ${p.found}\n\nWhat we did: ${p.move}\n\nIllustrative outcome: ${p.outcome}\n\nLesson: ${p.lesson}\n\n${SAMPLE_PROJECT_DISCLAIMER}`;
    const ok = await copyText(text);
    onToast(ok ? "Project story copied." : "Could not copy the story.");
  }
  return (
    <div className="tab-page">
      <div className="page-head">
        <div>
          <span className="section-kicker"><FileText size={13} /> Proof Vault</span>
          <h1>Projects that open doors.</h1>
          <p>Use these illustrative teardowns to show how you think. Replace them with your own verified client wins as you grow.</p>
        </div>
        <span className="pill pill-soft">Illustrative · not verified client results</span>
      </div>
      <div className="banner banner-warn"><AlertTriangle size={18} /><div><strong>Keep it honest.</strong><span>{SAMPLE_PROJECT_DISCLAIMER}</span></div></div>
      <div className="projects-grid">
        {SAMPLE_PROJECTS.map((p, i) => (
          <article className="project-card glass" key={p.id}>
            <div className="project-top">
              <span className="project-sector">{p.sector} · {p.location}</span>
              <ScenarioBadge />
            </div>
            <h2>{p.title}</h2>
            <div className="project-metrics">
              {p.metrics.map((m) => <div key={m.label}><strong>{m.value}</strong><span>{m.label}</span></div>)}
            </div>
            <div className="project-story">
              <div><span>Situation</span><p>{p.situation}</p></div>
              <div><span>What the analysis found</span><p>{p.found}</p></div>
              <div><span>The move</span><p>{p.move}</p></div>
              <div><span>Illustrative outcome</span><p>{p.outcome}</p></div>
            </div>
            <p className="project-lesson">“{p.lesson}”</p>
            <button className="btn btn-ghost btn-sm" onClick={() => copyProject(i)}><Copy size={15} /> Copy project story</button>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------- DATA ROOM ---------------------------------- */

export function DataRoomTab({
  detail,
  emailStatus,
  emailReady,
  busy,
  onEdit,
  onDelete,
  onSendReport,
  onAutoRenew,
  autoRenewBusy,
  onRevokeShareLink,
  onRegenerateShareLink,
  shareLinkBusy,
  googleSheetReady,
  onSyncSheet,
  sheetBusy,
  onDeleteAccount,
  onToast,
}: {
  detail: BusinessDetail;
  emailStatus: EmailResult | null;
  emailReady: boolean;
  busy: string | null;
  onEdit: () => void;
  onDelete: () => void;
  onSendReport: () => void;
  onAutoRenew?: (enabled: boolean) => void;
  autoRenewBusy?: boolean;
  onRevokeShareLink: () => void;
  onRegenerateShareLink: () => void;
  shareLinkBusy: boolean;
  googleSheetReady: boolean;
  onSyncSheet: () => void;
  sheetBusy: boolean;
  onDeleteAccount: () => void;
  onToast: (message: string) => void;
}) {

  const { business, input, websiteSnapshot, metrics: m } = detail;
  const money = (n: number) => formatMoney(n, input.currency);
  const shareUrl = detail.shareUrl ?? "";
  const contact = input.contactEmail;

  async function copyLink() {
    if (!shareUrl) return;
    const ok = await copyText(shareUrl);
    onToast(ok ? "Private client link copied." : "Could not copy the link.");
  }

  return (
    <div className="tab-page">
      <div className="page-head">
        <div>
          <span className="section-kicker"><ShieldCheck size={13} /> Secure data room</span>
          <h1>Business Data Room</h1>
          <p>Everything used in this analysis, your client link, email delivery, and your Power BI pack.</p>
        </div>
        <div className="page-head-actions">
          <button className="btn btn-ghost" onClick={onEdit}><Pencil size={15} /> Edit data</button>
          <button className="btn btn-primary" onClick={() => downloadExport(business.id)}><Download size={16} /> Power BI pack (.zip)</button>
        </div>
      </div>

      <div className="email-share-grid">
        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker"><Mail size={13} /> Automated report email</span><h3>Summary dashboard to the client's inbox</h3></div></div>
          {emailStatus ? (
            <div className={`email-status status-${emailStatus.status}`}>
              {emailStatus.status === "sent" ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
              <div>
                <strong>
                  {emailStatus.status === "sent" ? `Sent to ${emailStatus.to ?? contact}` : emailStatus.status === "failed" ? "Email failed" : emailStatus.status === "no_recipient" ? "No report email" : "Email is not connected"}
                </strong>
                <span>{emailStatus.message}</span>
              </div>
            </div>
          ) : (
            <p className="panel-text">
              Send the summary dashboard email to the report address when you are ready. Weekly reports also go out
              automatically while a paid plan is active.{" "}
              {emailReady ? "Resend is connected." : "Resend is not connected yet: add RESEND_API_KEY and EMAIL_FROM to .env.local."}
            </p>
          )}
          <div className="datapoint-list">
            <div><span>Report email</span><strong>{contact || "Not provided"}</strong></div>
            <div><span>Meeting link</span><strong>{input.meetingLink ? "Added to email + client dashboard" : "Not provided"}</strong></div>
            <div><span>Private client link</span><strong>{shareUrl ? "Active" : "Revoked or not created"}</strong></div>
          </div>
          <div className="panel-actions">
            <button className="btn btn-primary" onClick={onSendReport} disabled={!contact || busy === "email"}>
              {busy === "email" ? <Spinner label="Sending…"/> : <><Send size={15}/> {emailStatus ? "Send report again" : "Send report email"}</>}
            </button>
            <button className="btn btn-ghost" onClick={copyLink} disabled={!shareUrl}><Copy size={15}/> Copy client link</button>
            {shareUrl && <a className="btn btn-ghost" href={shareUrl} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Open client view</a>}
            {shareUrl ? (
              <button className="btn btn-ghost" onClick={onRevokeShareLink} disabled={shareLinkBusy}><Link size={15}/> Revoke client link</button>
            ) : (
              <button className="btn btn-ghost" onClick={onRegenerateShareLink} disabled={shareLinkBusy}><RefreshCw size={15}/> Create client link</button>
            )}
          </div>
          <p className="tiny-note">Revoking the client link turns off the old link for everyone. You can create a new link later.</p>
          {!emailReady && <p className="tiny-note">Email needs a Resend API key. With the test sender onboarding@resend.dev, Resend only delivers to your own account email until you verify a domain.</p>}
        </div>

        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker"><ShieldCheck size={13} /> Security posture</span><h3>How this business is protected</h3></div></div>
          <ul className="security-list">
            <li><CheckCircle2 size={16}/><span><strong>Encrypted at rest.</strong> Business inputs, analysis, website snapshot, prospects, and messages use AES-256-GCM.</span></li>
            <li><CheckCircle2 size={16}/><span><strong>Owner-scoped.</strong> Every API call requires your signed-in session and checks the record owner.</span></li>
            <li><CheckCircle2 size={16}/><span><strong>Private client view.</strong> The share link is read-only and hides raw inputs, contact email, and financing fields.</span></li>
            <li><CheckCircle2 size={16}/><span><strong>Server-only keys.</strong> Provider, email, and calling keys never reach the browser.</span></li>
            <li><CheckCircle2 size={16}/><span><strong>Data privacy.</strong> Contact email is used only to deliver reports and access codes. It is never sold or used for marketing.</span></li>
          </ul>
        </div>
      </div>

      <div className="data-grid">
        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker"><ShieldCheck size={13} /> Plan &amp; access</span><h3>{detail.access.planName}</h3></div></div>
          <div className="datapoint-list">
            <div><span>Status</span><strong>{detail.access.paid ? "Active" : "Locked"}</strong></div>
            <div><span>Access ends</span><strong>{detail.access.expiresAt ? new Date(detail.access.expiresAt).toLocaleDateString() : "No expiry set"}</strong></div>
            <div><span>Billing</span><strong>{detail.access.tier === "retainer" ? (detail.access.autoRenew ? "Monthly · auto-renew request on" : "Monthly · 30 days") : "One-time · 7 days"}</strong></div>
          </div>
          {detail.access.tier === "retainer" && onAutoRenew && (
            <>
              <p className="panel-text">
                Auto-renew records your request to continue. Access continues only after the next payment is confirmed.
                Turn it off to end access at the current paid period.
              </p>
              <button
                className="btn btn-ghost"
                onClick={() => onAutoRenew(!detail.access.autoRenew)}
                disabled={autoRenewBusy}
              >
                {detail.access.autoRenew ? "Turn off auto-renew" : "Turn on auto-renew"}
              </button>
            </>
          )}
        </div>

        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker"><Building2 size={13} /> Profile</span><h3>{business.name}</h3></div></div>
          <div className="datapoint-list">
            <div><span>Sector</span><strong>{business.sector}</strong></div>
            <div><span>Country</span><strong>{business.country}</strong></div>
            <div><span>Currency</span><strong>{business.currencyCode}</strong></div>
            <div><span>Website</span><strong>{business.website ? <a href={business.website} target="_blank" rel="noreferrer">{business.website.replace(/^https?:\/\//, "")}</a> : "Not provided"}</strong></div>
            <div><span>Description</span><strong>{business.description || "Not provided"}</strong></div>
          </div>
        </div>

        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker">Website scan</span><h3>{websiteSnapshot?.scanned ? "Public page summary" : "Not scanned"}</h3></div></div>
          {websiteSnapshot?.scanned ? (
            <>
              <div className="datapoint-list">
                <div><span>Title</span><strong>{websiteSnapshot.title || "—"}</strong></div>
                <div><span>Description</span><strong>{websiteSnapshot.description || "—"}</strong></div>
                {websiteSnapshot.headings.length > 0 && <div><span>Headings</span><strong>{websiteSnapshot.headings.slice(0, 5).join(" · ")}</strong></div>}
              </div>
              <p className="tiny-note">{websiteSnapshot.note}</p>
            </>
          ) : (
            <p className="panel-text">No website scan yet. Enable website scanning to capture the public page.</p>
          )}
        </div>

        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker"><FolderKanban size={13} /> Data pack</span><h3>All business data</h3></div></div>
          <div className="datapoint-list">
            <div><span>Products</span><strong>{m.products.length} items</strong></div>
            <div><span>Marketing channels</span><strong>{m.marketing.orders > 0 ? "Active" : "Not yet"}</strong></div>
            <div><span>Financing inputs</span><strong>{input.finance.loanBalance > 0 || input.finance.monthlyLoanPayment > 0 ? "Active" : "Not provided"}</strong></div>
            <div><span>Working capital</span><strong>{input.workingCapital.inventory > 0 || input.workingCapital.receivables > 0 || input.workingCapital.payables > 0 ? "Active" : "Not provided"}</strong></div>
            <div><span>Goals</span><strong>{input.goals.monthlyRevenueTarget > 0 ? "Active" : "Not provided"}</strong></div>
          </div>
          <div className="panel-actions">
            <button className="btn btn-primary" onClick={() => downloadExport(business.id)}><Download size={16}/> Download full pack (.zip)</button>
          </div>
        </div>

        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker"><FileSpreadsheet size={13} /> Client database</span><h3>Google Sheet sync</h3></div></div>
          <p>Send all of your clients and their latest numbers to your own Google Sheet. Each client gets one row in the Clients tab. Every sync adds a line to the Sync Log tab so you keep a history.</p>
          {googleSheetReady ? (
            <div className="panel-actions">
              <button className="btn btn-primary" onClick={onSyncSheet} disabled={sheetBusy}>
                {sheetBusy ? <Spinner label="Syncing…"/> : <><FileSpreadsheet size={16}/> Sync clients to Google Sheet</>}
              </button>
            </div>
          ) : (
            <p className="tiny-note">Google Sheet is not connected yet. Add GOOGLE_SHEET_WEBHOOK_URL and GOOGLE_SHEET_KEY to .env.local. Then paste your sheet script from integrations/google-sheet/Code.gs, set SHEET_KEY in the script properties, and deploy with access set to "Anyone".</p>
          )}
        </div>

        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker"><Trash2 size={13} /> Danger zone</span><h3>Delete this business</h3></div></div>
          <p>This removes the business, its report, chat history, email logs, and client link. It cannot be undone.</p>
          <button className="btn btn-danger" onClick={onDelete}><Trash2 size={16}/> Delete business</button>
        </div>

        <div className="glass panel-card">
          <div className="card-head"><div><span className="section-kicker"><Trash2 size={13} /> Account</span><h3>Delete my account</h3></div></div>
          <p>This deletes your account, all of your businesses, reports, chat history, prospect records, and client links. Active Stripe subscriptions are cancelled first. It cannot be undone.</p>
          <button className="btn btn-danger" onClick={onDeleteAccount}><Trash2 size={16}/> Delete account</button>
        </div>
      </div>

    </div>
  );
}
