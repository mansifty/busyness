import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  PhoneCall,
  Presentation,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import type { AnalysisReport, Metrics } from "../shared/types";
import { formatMoney, formatMultiple, formatPct } from "../shared/calc";
import { copyText } from "./api";
import { Scene3D } from "./Scene3D";
import { whatsappMeetingLink } from "./ui";

interface BoardroomProps {
  businessName: string;
  currency: string;
  metrics: Metrics;
  report: AnalysisReport;
  advisorName: string;
  meetingLink?: string;
  whatsappUsername?: string;
  whatsappPhone?: string;
  onClose: () => void;
}

export function Boardroom({
  businessName,
  currency,
  metrics: m,
  report,
  advisorName,
  meetingLink = "",
  whatsappUsername = "mansifff",
  whatsappPhone = "",
  onClose,
}: BoardroomProps) {
  const money = (n: number) => formatMoney(n, currency);
  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const total = 11;
  const waUser = (whatsappUsername || "mansifff").replace(/^@/, "");
  const whatsappHref = whatsappMeetingLink(
    waUser,
    whatsappPhone,
    `Hi @${waUser}, I read the Busyness report for ${businessName}. Please send me a meeting link for the 15-minute review. Key numbers: revenue ${money(m.totalRevenue)}, net profit ${money(m.netProfit)}, health score ${m.healthScore}/100.`,
  );
  const go = (next: number) => setIndex(Math.max(0, Math.min(total - 1, next)));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight" || event.key === " ") {
        event.preventDefault();
        setIndex((i) => Math.min(total - 1, i + 1));
      }
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const loss = m.products.filter((p) => p.netProfit < -0.005);
  const worst = [...m.products].sort((a, b) => a.netProfit - b.netProfit)[0];
  const best = [...m.products].sort((a, b) => b.netProfit - a.netProfit)[0];
  const totalLeak = Math.abs(loss.reduce((sum, p) => sum + p.netProfit, 0));
  const brief = report.executiveBrief;
  const mr = report.marketResearch;
  const sa = report.stakeholderAlignment;
  const dashRows = [
    { label: "Revenue", value: m.totalRevenue, note: `Everything sold this month. Gross margin is ${formatPct(m.grossMarginPct)} after product cost.` },
    { label: "Gross profit", value: m.grossProfit, note: `Revenue minus cost of goods (${money(m.totalCogs)}). This pays overheads, marketing, and financing.` },
    { label: "EBITDA", value: m.ebitda, note: `After overheads (${money(m.overheadsTotal)}) and marketing (${money(m.marketingSpend)}). Margin ${formatPct(m.ebitdaMarginPct)}.` },
    { label: "Net profit after tax", value: m.netProfit, note: `After depreciation, interest, and tax. Net margin ${formatPct(m.netMarginPct)}.` },
    { label: "Free cash flow", value: m.freeCashFlow, note: `After loan principal (${money(m.principalRepaid)}) and capex (${money(m.monthlyCapex)}). Cash covers ${m.cashRunwayLabel}.` },
  ];
  const dashMax = Math.max(...dashRows.map((r) => Math.abs(r.value)), 1);
  const dashboardLine = `${businessName} earns ${money(m.totalRevenue)} in revenue and ${m.netProfit >= 0 ? "keeps" : "loses"} ${money(Math.abs(m.netProfit))} after tax. Gross margin is ${formatPct(m.grossMarginPct)} and free cash flow is ${money(m.freeCashFlow)}. ${loss.length > 0 ? `${loss.length} product${loss.length > 1 ? "s leak" : " leaks"} ${money(totalLeak)} a month; ${worst?.name ?? "the weakest offer"} is the biggest leak.` : "Every active product is profitable after full costs."}`;

  const leadershipMessage = [
    brief.openingLine,
    "",
    `Key numbers for ${businessName}:`,
    `- Revenue: ${money(m.totalRevenue)}`,
    `- Net profit after tax: ${money(m.netProfit)} (${formatPct(m.netMarginPct)} margin)`,
    `- Free cash flow: ${money(m.freeCashFlow)}`,
    `- Break-even revenue: ${m.breakEvenRevenue === null ? "not reachable at current margin" : money(m.breakEvenRevenue)}`,
    loss.length > 0
      ? `- Leak: ${loss.length} product${loss.length > 1 ? "s lose" : " loses"} ${money(totalLeak)} a month after all allocated costs`
      : `- Profit mix: ${formatPct(m.profitableRevenueSharePct)} of revenue comes from profitable products`,
    "",
    brief.meetingGoal,
    "",
    brief.closeLine,
    meetingLink ? `\nBook the 15-minute review: ${meetingLink}` : "",
  ].join("\n");

  async function copyPitch() {
    const ok = await copyText(leadershipMessage);
    setCopied(ok);
    setTimeout(() => setCopied(false), 2200);
  }

  const slides: { label: string; content: React.ReactNode }[] = [
    {
      label: "Cover",
      content: (
        <div className="br-cover">
          <Scene3D variant="boardroom" className="br-scene" />
          <div className="br-cover-inner">
            <span className="br-kicker"><Presentation size={15} /> Boardroom Mode · prepared by {advisorName}</span>
            <h2>{businessName}</h2>
            <p className="br-cover-title">The profit truth. The fix. The ask.</p>
            <div className="br-cover-meta">
              <div><strong>{m.healthScore}</strong><span>Health score</span></div>
              <div><strong className={m.netProfit < 0 ? "neg" : ""}>{money(m.netProfit)}</strong><span>Net profit after tax</span></div>
              <div><strong>{m.cashRunwayLabel}</strong><span>Cash runway</span></div>
              <div><strong>{formatPct(m.grossMarginPct)}</strong><span>Gross margin</span></div>
            </div>
            <div className="br-final-actions" style={{ justifyContent: "center" }}>
              <a className="btn btn-primary" href={whatsappHref} target="_blank" rel="noreferrer">
                <MessageCircle size={16} /> Ask for a meeting link on WhatsApp @{waUser}
              </a>
            </div>
            <p className="br-hint">Use ← → or the buttons below. Press Esc to leave.</p>
          </div>
        </div>
      ),
    },
    {
      label: "Headline",
      content: (
        <div className="br-slide">
          <span className="br-kicker">01 · The headline</span>
          <h3>What leadership needs to hear first.</h3>
          <p className="br-lead">{report.executiveSummary}</p>
          <div className="br-stat-row">
            <div><span>Revenue</span><strong>{money(m.totalRevenue)}</strong></div>
            <div><span>EBITDA</span><strong>{money(m.ebitda)}</strong></div>
            <div><span>Net profit after tax</span><strong className={m.netProfit < 0 ? "neg" : ""}>{money(m.netProfit)}</strong></div>
            <div><span>Free cash flow</span><strong className={m.freeCashFlow < 0 ? "neg" : ""}>{money(m.freeCashFlow)}</strong></div>
          </div>
          <div className="br-quote">
            <strong>Opening line for you:</strong> “{brief.openingLine}”
          </div>
        </div>
      ),
    },
    {
      label: "Dashboard",
      content: (
        <div className="br-slide">
          <span className="br-kicker">01b · Dashboard in one view</span>
          <h3>{businessName} at a glance.</h3>
          <p className="br-lead">
            Read the dashboard top to bottom. Revenue is what comes in. Gross profit is after product cost. Net
            profit is after every cost, including tax. Free cash flow is the cash left after loan principal and
            capex. Each bar is scaled to the largest number so the gaps are easy to see.
          </p>
          <div className="br-dash-list">
            {dashRows.map((row) => (
              <div className="br-dash-row" key={row.label}>
                <div className="br-dash-top">
                  <span>{row.label}</span>
                  <strong className={row.value < 0 ? "neg" : ""}>{money(row.value)}</strong>
                </div>
                <div className="br-dash-track">
                  <i
                    className={row.value < 0 ? "neg" : ""}
                    style={{ width: `${Math.max(2, (Math.abs(row.value) / dashMax) * 100)}%` }}
                  />
                </div>
                <p>{row.note}</p>
              </div>
            ))}
          </div>
          <div className="br-quote">
            <strong>How to describe it in the room:</strong> “{dashboardLine}”
          </div>
        </div>
      ),
    },
    {
      label: "Market",
      content: (
        <div className="br-slide">
          <span className="br-kicker">01c · Market comparison</span>
          <h3>How {businessName} compares with the market.</h3>
          {mr ? (
            <>
              <p className="br-lead">{mr.positioning}</p>
              <div className="br-market-list">
                {mr.comparisons.map((c) => (
                  <div className="br-market-row" key={c.metric}>
                    <div className="br-market-head">
                      <strong>{c.metric}</strong>
                      <span className={`br-badge ${c.status === "below" ? "red" : ""}`}>
                        {c.status === "above" ? "Above range" : c.status === "below" ? "Below range" : c.status === "within" ? "Inside range" : c.companyNumber !== null && c.benchmarkLow === null && c.benchmarkHigh === null ? "No public benchmark" : "Not measured"}
                      </span>
                    </div>
                    <div className="br-market-values">
                      <span>Company: <strong>{c.companyValue}</strong></span>
                      <span>Benchmark: <strong>{c.benchmarkRange}</strong></span>
                      <span>{c.gap}</span>
                    </div>
                    <p>{c.description}</p>
                  </div>
                ))}
              </div>
              <div className="br-quote">
                <strong>Market growth context:</strong> {mr.growth.companyGrowthPct === null ? "Company growth is not measured. " : `Company growth is ${mr.growth.companyGrowthPct.toFixed(1)}%. `}
                {mr.growth.note}
              </div>
              {mr.competitors.length > 0 && (
                <div className="br-market-list">
                  {mr.competitors.map((c) => (
                    <div className="br-market-row" key={`${c.name}-${c.url}`}>
                      <div className="br-market-head">
                        <strong>{c.name}</strong>
                        <span className="br-badge">{c.scanned ? "Public page checked" : "Not checked"}</span>
                      </div>
                      <p>{c.summary}</p>
                    </div>
                  ))}
                </div>
              )}
              <p className="br-hint">
                Sources: {mr.sources.map((s) => s.name).join("; ")}. {mr.limitations.slice(0, 2).join(" ")}
              </p>
            </>
          ) : (
            <p className="br-lead">Market comparison is missing in this saved report. Re-run the analysis to build it.</p>
          )}
        </div>
      ),
    },
    {
      label: "Stakeholder",
      content: (
        <div className="br-slide">
          <span className="br-kicker">01d · Stakeholder and analyst support</span>
          <h3>What the stakeholder asked for, and how we support it.</h3>
          {sa ? (
            <>
              <p className="br-lead">{sa.summary}</p>
              <div className="br-stakeholder-grid">
                <div className="br-stakeholder-card">
                  <span className="br-num">STAKEHOLDER</span>
                  <h4>{sa.primaryStakeholder}</h4>
                  <p><strong>Mission:</strong> {sa.mission || "Not provided. Add it to tailor the plan."}</p>
                  {sa.goals.length > 0 && <p><strong>Goals:</strong> {sa.goals.join("; ")}</p>}
                  {sa.requirements.length > 0 && <p><strong>Requirements:</strong> {sa.requirements.join("; ")}</p>}
                  {sa.constraints.length > 0 && <p><strong>Constraints:</strong> {sa.constraints.join("; ")}</p>}
                  {sa.successMetrics.length > 0 && <p><strong>Success measures:</strong> {sa.successMetrics.join("; ")}</p>}
                </div>
              </div>
              <div className="br-market-list">
                {sa.supportPlan.slice(0, 5).map((item) => (
                  <div className="br-market-row" key={item.need}>
                    <div className="br-market-head">
                      <strong>{item.need}</strong>
                      <span className="br-badge">Owner: {item.owner}</span>
                    </div>
                    <p>{item.support}</p>
                    <p className="br-hint">Proof: {item.proof}</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="br-lead">Stakeholder alignment is missing in this saved report. Re-run the analysis.</p>
          )}
        </div>
      ),
    },
    {
      label: "The leak",
      content: (
        <div className="br-slide">
          <span className="br-kicker">02 · Where the money leaks</span>
          <h3>{loss.length > 0 ? `${money(totalLeak)} a month is leaking.` : "No product leaks after full costs."}</h3>
          {loss.length > 0 ? (
            <>
              <p className="br-lead">
                These products lose money after their share of overhead, marketing, depreciation, and interest.
                {worst ? ` ${worst.name} is the biggest leak at ${money(worst.netProfit)} a month.` : ""}
              </p>
              <div className="br-leak-list">
                {loss.map((p) => (
                  <div className="br-leak-card" key={p.id}>
                    <div>
                      <span className="br-badge red">Leak</span>
                      <h4>{p.name}</h4>
                      <p>{p.verdict}</p>
                    </div>
                    <strong>{money(p.netProfit)}<span>/mo</span></strong>
                  </div>
                ))}
              </div>
              {worst && (
                <div className="br-quote">
                  <strong>Your line:</strong> “{worst.action}”
                </div>
              )}
            </>
          ) : (
            <>
              <p className="br-lead">
                Every active product is profitable after full costs. {best ? `${best.name} is the profit engine at ${money(best.netProfit)} a month.` : ""}
              </p>
              <div className="br-quote">
                <strong>Your line:</strong> “The leak is not a product. It is concentration and marketing payback. Protect {best?.name ?? "the hero offer"} and build a second engine.”
              </div>
            </>
          )}
        </div>
      ),
    },
    {
      label: "X-Ray",
      content: (
        <div className="br-slide">
          <span className="br-kicker">03 · What other analysts miss</span>
          <h3>X-Ray Signals.</h3>
          <p className="br-lead">These are the patterns that change the decision in the room.</p>
          <div className="br-signal-grid">
            {report.deepSignals.slice(0, 4).map((s) => (
              <div className={`br-signal sev-${s.severity}`} key={s.title}>
                <span className="br-badge">{s.severity}</span>
                <h4>{s.title}</h4>
                <strong>{s.headline}</strong>
                <p>{s.detail}</p>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      label: "KPI truth",
      content: (
        <div className="br-slide">
          <span className="br-kicker">04 · The numbers, corrected</span>
          <h3>Use these definitions in the room.</h3>
          <div className="br-kpi-grid">
            {report.kpiCorrections.slice(0, 4).map((k) => (
              <div className="br-kpi-card" key={k.kpi}>
                <span>{k.kpi}</span>
                <strong>{k.headline}</strong>
                <p>{k.formula}</p>
              </div>
            ))}
          </div>
          <div className="br-quote">
            <strong>CFO line:</strong> “{brief.stakeholders.find((s) => /CFO|Finance/i.test(s.role))?.talkTrack ?? `${money(m.netProfit)} net profit and ${money(m.freeCashFlow)} free cash flow. Cash covers ${m.cashRunwayLabel}.`}”
          </div>
        </div>
      ),
    },
    {
      label: "Growth engine",
      content: (
        <div className="br-slide">
          <span className="br-kicker">05 · The growth engine</span>
          <h3>{report.marketingPlan.positioning}</h3>
          <p className="br-lead">{report.marketingPlan.budgetRecommendation}</p>
          <div className="br-channel-grid">
            {report.marketingPlan.channels.slice(0, 4).map((ch) => (
              <div className="br-channel" key={ch.name}>
                <div className="br-channel-head"><strong>{ch.name}</strong><span>{ch.budgetSharePct}%</span></div>
                <div className="br-channel-bar"><i style={{ width: `${ch.budgetSharePct}%` }} /></div>
                <p>{ch.firstAction}</p>
              </div>
            ))}
          </div>
          <div className="br-quote">
            <strong>CMO line:</strong> “{brief.stakeholders.find((s) => /CMO|Marketing/i.test(s.role))?.talkTrack ?? report.marketingPlan.budgetRecommendation}”
          </div>
        </div>
      ),
    },
    {
      label: "What to acquire",
      content: (
        <div className="br-slide">
          <span className="br-kicker">06 · What to approve or acquire</span>
          <h3>Take these decisions from the room.</h3>
          <div className="br-acquire-grid">
            {brief.whatToAcquire.map((a, i) => (
              <div className="br-acquire-card" key={a.item}>
                <span className="br-num">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h4>{a.item}</h4>
                  <p>{a.why}</p>
                  <div className="br-acquire-meta"><span>{a.budget}</span><span>Owner: {a.owner}</span></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      label: "The ask",
      content: (
        <div className="br-slide">
          <span className="br-kicker">07 · Your opening, the ask, the close</span>
          <h3>Lead the conversation.</h3>
          <div className="br-ask-grid">
            <div className="br-ask-col">
              <h4><Sparkles size={16} /> Open with this</h4>
              <p>“{brief.openingLine}”</p>
              <h4><Target size={16} /> Meeting goal</h4>
              <p>{brief.meetingGoal}</p>
              <h4><TrendingUp size={16} /> Close with this</h4>
              <p>“{brief.closeLine}”</p>
            </div>
            <div className="br-ask-col">
              <h4><PhoneCall size={16} /> Leader-by-leader asks</h4>
              {brief.stakeholders.slice(0, 4).map((s) => (
                <div className="br-stakeholder" key={s.role}>
                  <strong>{s.role}</strong>
                  <span>{s.askThemToApprove}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="br-final-actions">
            <button className="btn btn-primary" onClick={copyPitch}>
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied leadership message" : "Copy leadership message"}
            </button>
            {meetingLink && (
              <a className="btn btn-ghost" href={meetingLink} target="_blank" rel="noreferrer">
                <ExternalLink size={16} /> Open meeting link
              </a>
            )}
            <a className="btn btn-primary" href={whatsappHref} target="_blank" rel="noreferrer">
              <MessageCircle size={16} /> Ask for a meeting link on WhatsApp @{waUser}
            </a>
          </div>
        </div>
      ),
    },
  ];

  return createPortal(
    <div className="boardroom" role="dialog" aria-modal="true" aria-label="Boardroom Mode">
      <div className="br-bg" aria-hidden="true" />
      <header className="br-top">
        <div className="br-brand"><Presentation size={18} /> Boardroom Mode <span>· {businessName}</span></div>
        <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /> Exit</button>
      </header>

      <div className="br-stage">
        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            className="br-slide-wrap"
            initial={{ opacity: 0, y: 26, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.99 }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          >
            {slides[index].content}
          </motion.div>
        </AnimatePresence>
      </div>

      <footer className="br-bottom">
        <button className="btn btn-ghost" onClick={() => go(index - 1)} disabled={index === 0}>
          <ArrowLeft size={17} /> Back
        </button>
        <div className="br-dots" role="tablist" aria-label="Slides">
          {slides.map((s, i) => (
            <button
              key={s.label}
              className={i === index ? "active" : ""}
              onClick={() => go(i)}
              title={s.label}
              aria-label={`Go to slide ${i + 1}: ${s.label}`}
            />
          ))}
        </div>
        <span className="br-Counter">{index + 1} / {total} · {slides[index].label}</span>
        <button className="btn btn-primary" onClick={() => go(index + 1)} disabled={index === total - 1}>
          Next <ArrowRight size={17} />
        </button>
      </footer>
    </div>,
    document.body,
  );
}
