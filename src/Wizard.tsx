import { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Download,
  FileSpreadsheet,
  Landmark,
  Megaphone,
  Package,
  Plus,
  ReceiptText,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Users,
  Wand2,
} from "lucide-react";
import {
  COUNTRIES,
  CURRENCIES,
  SECTORS,
  emptyInput,
  type BusinessInput,
  type MetaResponse,
  type ProductInput,
  type Sector,
} from "../shared/types";
import { computeMetrics, dataQualityWarnings, formatMoney, formatPct } from "../shared/calc";
import { downloadExcelTemplate, parseBusinessWorkbook } from "./excel";
import { Logo, Spinner } from "./ui";

const STEPS = [
  { label: "Identity", icon: Building2 },
  { label: "Stakeholder", icon: Users },
  { label: "Products", icon: Package },
  { label: "Costs & cash", icon: ReceiptText },
  { label: "Finance", icon: Landmark },
  { label: "Marketing", icon: Megaphone },
];

export function sampleBusiness(): BusinessInput {
  return {
    businessName: "Nokshi Studio",
    sector: "Retail & E-commerce",
    country: "Bangladesh",
    currency: "BDT",
    website: "https://example.com",
    description:
      "A Dhaka-based clothing label selling handmade panjabi, sarees, gift boxes, and kids kurta through its website and Facebook page.",
    contactEmail: "",
    meetingLink: "https://meet.google.com/demo-review",
    stakeholder: {
      primaryStakeholder: "Nusrat Jahan, Founder & CEO",
      decisionMakers: "Nusrat Jahan — Founder & CEO\nImran Kabir — Finance lead\nSadia Rahman — Marketing lead",
      mission: "Make handloom clothing easy to buy online without losing the craft story.",
      goals: "Reach ৳850,000 monthly revenue\nFix the loss on Cotton Saree\nLift net margin to 12% in 90 days",
      requirements: "Clear product-level profit truth\nA 30-day plan the team can follow\nWeekly scorecard for the leadership meeting",
      constraints: "No new loan this quarter\nKeep the core team of 6\nProtect the handmade brand position",
      successMetrics: "Net margin above 12%\nMarketing MER above 3x\nNo product losing money after full costs",
      timeline: "90 days",
      budgetAvailable: 20000,
      riskTolerance: "medium",
      supportNeeds: "Pricing decisions and boardroom talk track",
      competitors: "https://example.com",
    },
    products: [
      { id: crypto.randomUUID(), name: "Handmade Panjabi", unitsSold: 120, unitPrice: 3200, unitCost: 1500 },
      { id: crypto.randomUUID(), name: "Cotton Saree", unitsSold: 45, unitPrice: 2600, unitCost: 2900 },
      { id: crypto.randomUUID(), name: "Gift Box", unitsSold: 80, unitPrice: 1250, unitCost: 700 },
      { id: crypto.randomUUID(), name: "Kids Kurta", unitsSold: 60, unitPrice: 950, unitCost: 620 },
    ],
    overheads: { payroll: 85000, rent: 45000, software: 8000, other: 12000 },
    marketing: {
      monthlySpend: 65000,
      websiteVisitors: 18000,
      leads: 420,
      newCustomers: 95,
      orders: 260,
      returningCustomers: 35,
    },
    cash: { cashBalance: 420000, previousMonthRevenue: 610000 },
    finance: {
      loanBalance: 600000,
      annualInterestRatePct: 13,
      monthlyLoanPayment: 18000,
      monthlyDepreciation: 8000,
      taxRatePct: 25,
      monthlyCapex: 5000,
      otherMonthlyIncome: 0,
    },
    workingCapital: { inventory: 260000, receivables: 45000, payables: 90000 },
    goals: { monthlyRevenueTarget: 850000, ownerDrawings: 60000 },
  };
}

function NumInput({
  label,
  value,
  onChange,
  hint,
  prefix,
  suffix,
  placeholder,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  hint?: string;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
  step?: number;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="input-affix">
        {prefix && <i>{prefix}</i>}
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          value={value === 0 ? "" : value}
          placeholder={placeholder ?? "0"}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        />
        {suffix && <em>{suffix}</em>}
      </div>
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Wizard({
  initial,
  mode,
  meta,
  submitting,
  submitError,
  onCancel,
  onSubmit,
}: {
  initial: BusinessInput | null;
  mode: "create" | "edit";
  meta: MetaResponse | null;
  submitting: boolean;
  submitError: string;
  onCancel?: () => void;
  onSubmit: (input: BusinessInput) => void;
}) {
  const [data, setData] = useState<BusinessInput>(() => initial ?? emptyInput());
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [excelMsg, setExcelMsg] = useState("");
  const [excelErr, setExcelErr] = useState("");
  const [excelBusy, setExcelBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleExcel(file: File | null) {
    if (!file) return;
    setExcelBusy(true);
    setExcelErr("");
    setExcelMsg("");
    try {
      const result = await parseBusinessWorkbook(file, data);
      setData(result.input);
      setExcelMsg(result.notes.join(" "));
      setError("");
      setStep(result.input.products.some((p) => p.name && p.unitPrice > 0) ? 2 : 0);
    } catch (err) {
      setExcelErr(err instanceof Error ? err.message : "Could not read that file.");
    } finally {
      setExcelBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  const metrics = useMemo(() => computeMetrics(data), [data]);
  const warnings = useMemo(() => dataQualityWarnings(data), [data]);
  const money = (n: number) => formatMoney(n, data.currency);

  function patch(part: Partial<BusinessInput>) {
    setData((d) => ({ ...d, ...part }));
  }
  function updateProduct(id: string, part: Partial<ProductInput>) {
    setData((d) => ({ ...d, products: d.products.map((p) => (p.id === id ? { ...p, ...part } : p)) }));
  }
  function addProduct() {
    setData((d) => ({
      ...d,
      products: [...d.products, { id: crypto.randomUUID(), name: "", unitsSold: 0, unitPrice: 0, unitCost: 0 }],
    }));
  }
  function removeProduct(id: string) {
    setData((d) => (d.products.length > 1 ? { ...d, products: d.products.filter((p) => p.id !== id) } : d));
  }

  function validateStep(current: number): string {
    if (current === 0) {
      if (data.businessName.trim().length < 2) return "Enter the business name.";
      if (data.website.trim()) {
        try {
          const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(data.website) ? data.website : `https://${data.website}`);
          if (!["http:", "https:"].includes(u.protocol)) return "Website must start with http:// or https://.";
        } catch {
          return "Website link is not valid.";
        }
      }
      if (data.contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.contactEmail.trim())) {
        return "Enter a valid report email or leave it blank.";
      }
      if (data.meetingLink.trim()) {
        try {
          new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(data.meetingLink) ? data.meetingLink : `https://${data.meetingLink}`);
        } catch {
          return "Meeting link is not valid. Paste a full Zoom, Google Meet, or Teams link.";
        }
      }
    }
    if (current === 1) {
      if (!data.stakeholder.primaryStakeholder.trim()) return "Name the main stakeholder or decision maker.";
      if (!data.stakeholder.mission.trim()) return "Add the stakeholder mission or top goal so the analysis can follow it.";
    }
    if (current === 2) {
      if (data.products.some((p) => !p.name.trim())) return "Every product needs a name.";
      if (!data.products.some((p) => p.unitsSold > 0 && p.unitPrice > 0)) {
        return "Add at least one product with units sold and a price above zero.";
      }
    }
    return "";
  }

  function next() {
    const problem = validateStep(step);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function back() {
    setError("");
    setStep((s) => Math.max(0, s - 1));
  }
  function finalSubmit() {
    for (let i = 0; i < STEPS.length; i += 1) {
      const problem = validateStep(i);
      if (problem) {
        setStep(i);
        setError(problem);
        return;
      }
    }
    setError("");
    onSubmit(data);
  }

  const stepError = error || submitError;
  const lossCount = metrics.products.filter((p) => p.netProfit < -0.005).length;

  return (
    <div className="wizard-page">
      <div className="wizard-bg" aria-hidden="true" />
      <header className="wizard-top">
        <Logo />
        <div className="wizard-top-right">
          <span className="pill pill-soft"><ShieldCheck size={13} /> Encrypted at rest</span>
          {onCancel && (
            <button className="btn btn-ghost btn-sm" onClick={onCancel}>
              <ArrowLeft size={15} /> Back
            </button>
          )}
        </div>
      </header>

      <div className="wizard-shell">
        <div className="wizard-main">
          <div className="wizard-heading">
            <span className="section-kicker">{mode === "edit" ? "Update the numbers" : "New business review"}</span>
            <h1>{mode === "edit" ? `Edit ${data.businessName || "business"}` : "Give Busyness the facts."}</h1>
            <p>
              Use monthly numbers in {data.currency}. If you are unsure about an item, leave it at zero. The report
              will flag the gap instead of guessing.
            </p>
            {mode === "create" && (
              <button
                type="button"
                className="btn btn-ghost btn-sm sample-btn"
                onClick={() => {
                  setData(sampleBusiness());
                  setError("");
                  setStep(2);
                }}
              >
                <Wand2 size={15} /> Load sample business
              </button>
            )}
          </div>

          <div className="excel-upload glass">
            <div className="excel-upload-icon"><FileSpreadsheet size={22} /></div>
            <div className="excel-upload-copy">
              <strong>Have an Excel or CSV file?</strong>
              <span>Upload your product and cost sheet. We read products, sales, costs, cash, finance, working capital, and goals. The file is parsed in your browser and is not stored.</span>
            </div>
            <div className="excel-upload-actions">
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="sr-only"
                onChange={(e) => handleExcel(e.target.files?.[0] ?? null)}
              />
              <button type="button" className="btn btn-primary btn-sm" onClick={() => fileRef.current?.click()} disabled={excelBusy}>
                {excelBusy ? <Spinner label="Reading file…" /> : <><Upload size={15} /> Upload Excel / CSV</>}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadExcelTemplate(data)}>
                <Download size={15} /> Download template
              </button>
            </div>
            {excelErr && <div className="alert alert-error excel-msg">{excelErr}</div>}
            {excelMsg && <div className="excel-msg excel-ok">{excelMsg}</div>}
          </div>

          <div className="wizard-steps" role="tablist" aria-label="Steps">
            {STEPS.map((s, i) => (
              <button
                key={s.label}
                type="button"
                role="tab"
                aria-selected={i === step}
                className={`wizard-step ${i === step ? "active" : ""} ${i < step ? "done" : ""}`}
                onClick={() => {
                  if (i <= step) {
                    setError("");
                    setStep(i);
                  }
                }}
              >
                <span className="wizard-step-dot">{i < step ? <Check size={13} /> : <s.icon size={15} />}</span>
                <span>{s.label}</span>
              </button>
            ))}
          </div>
          <div className="wizard-progress"><span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>

          {stepError && <div className="alert alert-error" role="alert">{stepError}</div>}

          <motion.div key={step} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
            {step === 0 && (
              <div className="form-card glass">
                <h2><Building2 size={19} /> Business identity</h2>
                <div className="form-grid two">
                  <label className="field span-2">
                    <span>Business name</span>
                    <input
                      value={data.businessName}
                      onChange={(e) => patch({ businessName: e.target.value })}
                      placeholder="e.g. Nokshi Studio"
                      maxLength={90}
                    />
                  </label>
                  <label className="field">
                    <span>Sector</span>
                    <select value={data.sector} onChange={(e) => patch({ sector: e.target.value as Sector })}>
                      {SECTORS.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Country / market</span>
                    <select value={data.country} onChange={(e) => patch({ country: e.target.value })}>
                      {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Currency</span>
                    <select value={data.currency} onChange={(e) => patch({ currency: e.target.value })}>
                      {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.label}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Website link <em>optional</em></span>
                    <input
                      value={data.website}
                      onChange={(e) => patch({ website: e.target.value })}
                      placeholder="https://business.com"
                      maxLength={300}
                    />
                  </label>
                  <label className="field span-2">
                    <span>What does the business sell? <em>optional, helps the advice</em></span>
                    <textarea
                      rows={3}
                      value={data.description}
                      onChange={(e) => patch({ description: e.target.value })}
                      placeholder="Main offer, who buys it, how orders come in, and anything unusual about this month."
                      maxLength={700}
                    />
                  </label>
                  <label className="field">
                    <span>Report email <em>optional</em></span>
                    <input
                      type="email"
                      value={data.contactEmail}
                      onChange={(e) => patch({ contactEmail: e.target.value })}
                      placeholder="owner@business.com"
                      maxLength={254}
                    />
                    <small>The summary dashboard is emailed here right after the first analysis.</small>
                  </label>
                  <label className="field">
                    <span>Your meeting link <em>optional</em></span>
                    <input
                      value={data.meetingLink}
                      onChange={(e) => patch({ meetingLink: e.target.value })}
                      placeholder="https://meet.google.com/..."
                      maxLength={500}
                    />
                    <small>Added to the report email and the client dashboard so they can book the review.</small>
                  </label>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="form-card glass">
                <h2><Users size={19} /> Stakeholder, mission, and requirements</h2>
                <p className="form-hint">
                  A senior analyst learns the stakeholder first. Write their mission, goals, requirements, limits, and
                  success measures. The review, market comparison, and boardroom script will follow these words.
                </p>
                <div className="form-grid two">
                  <label className="field span-2">
                    <span>Primary stakeholder <em>name and role</em></span>
                    <input
                      value={data.stakeholder.primaryStakeholder}
                      onChange={(e) => patch({ stakeholder: { ...data.stakeholder, primaryStakeholder: e.target.value } })}
                      placeholder="e.g. Nusrat Jahan, Founder & CEO"
                      maxLength={160}
                    />
                  </label>
                  <label className="field span-2">
                    <span>Other decision makers <em>one per line</em></span>
                    <textarea
                      rows={2}
                      value={data.stakeholder.decisionMakers}
                      onChange={(e) => patch({ stakeholder: { ...data.stakeholder, decisionMakers: e.target.value } })}
                      placeholder="Name — role, one per line"
                      maxLength={400}
                    />
                  </label>
                  <label className="field span-2">
                    <span>Mission <em>why this business exists and what it is trying to achieve</em></span>
                    <textarea
                      rows={2}
                      value={data.stakeholder.mission}
                      onChange={(e) => patch({ stakeholder: { ...data.stakeholder, mission: e.target.value } })}
                      placeholder="What is the stakeholder trying to build?"
                      maxLength={500}
                    />
                  </label>
                  <label className="field">
                    <span>Top goals <em>one per line</em></span>
                    <textarea
                      rows={3}
                      value={data.stakeholder.goals}
                      onChange={(e) => patch({ stakeholder: { ...data.stakeholder, goals: e.target.value } })}
                      placeholder="e.g. Reach ৳850,000 monthly revenue\nLift net margin to 12% in 90 days"
                      maxLength={600}
                    />
                  </label>
                  <label className="field">
                    <span>Requirements <em>what the stakeholder needs from this review</em></span>
                    <textarea
                      rows={3}
                      value={data.stakeholder.requirements}
                      onChange={(e) => patch({ stakeholder: { ...data.stakeholder, requirements: e.target.value } })}
                      placeholder="e.g. Product-level profit truth\nA plan the team can follow"
                      maxLength={600}
                    />
                  </label>
                  <label className="field">
                    <span>Constraints <em>limits the plan must respect</em></span>
                    <textarea
                      rows={2}
                      value={data.stakeholder.constraints}
                      onChange={(e) => patch({ stakeholder: { ...data.stakeholder, constraints: e.target.value } })}
                      placeholder="e.g. No new loan this quarter\nKeep the core team"
                      maxLength={500}
                    />
                  </label>
                  <label className="field">
                    <span>Success metrics <em>how the stakeholder judges success</em></span>
                    <textarea
                      rows={2}
                      value={data.stakeholder.successMetrics}
                      onChange={(e) => patch({ stakeholder: { ...data.stakeholder, successMetrics: e.target.value } })}
                      placeholder="e.g. Net margin above 12%\nMER above 3x"
                      maxLength={400}
                    />
                  </label>
                  <label className="field">
                    <span>Decision timeline</span>
                    <input
                      value={data.stakeholder.timeline}
                      onChange={(e) => patch({ stakeholder: { ...data.stakeholder, timeline: e.target.value } })}
                      placeholder="e.g. 30 days, 90 days, Q1"
                      maxLength={160}
                    />
                  </label>
                  <NumInput
                    label="Budget available for change"
                    value={data.stakeholder.budgetAvailable}
                    onChange={(n) => patch({ stakeholder: { ...data.stakeholder, budgetAvailable: n } })}
                    prefix={data.currency}
                    hint="Cash the stakeholder can release without new debt. Use 0 if none."
                  />
                  <label className="field">
                    <span>Risk tolerance</span>
                    <select
                      value={data.stakeholder.riskTolerance}
                      onChange={(e) =>
                        patch({
                          stakeholder: {
                            ...data.stakeholder,
                            riskTolerance: e.target.value as "low" | "medium" | "high",
                          },
                        })
                      }
                    >
                      <option value="low">Low — protect cash and avoid big bets</option>
                      <option value="medium">Medium — small capped tests</option>
                      <option value="high">High — can test faster growth moves</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>Where do you need analyst support? <em>optional</em></span>
                    <textarea
                      rows={2}
                      value={data.stakeholder.supportNeeds}
                      onChange={(e) => patch({ stakeholder: { ...data.stakeholder, supportNeeds: e.target.value } })}
                      placeholder="e.g. pricing decisions, boardroom talk track, cash planning"
                      maxLength={500}
                    />
                  </label>
                  <label className="field span-2">
                    <span>Competitors to check <em>website links or names, one per line, up to 4</em></span>
                    <textarea
                      rows={2}
                      value={data.stakeholder.competitors}
                      onChange={(e) => patch({ stakeholder: { ...data.stakeholder, competitors: e.target.value } })}
                      placeholder="https://competitor-one.com\nhttps://competitor-two.com"
                      maxLength={500}
                    />
                    <small>Busyness reads only public pages. It never invents competitor revenue or private data.</small>
                  </label>
                </div>
                <div className="inline-insight">
                  <strong><Target size={14} /> Stakeholder-first analysis</strong>
                  <span>This input shapes the executive brief, market comparison, and support plan.</span>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="form-card glass">
                <div className="form-card-head">
                  <h2><Package size={19} /> Products or services</h2>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={addProduct}>
                    <Plus size={15} /> Add product
                  </button>
                </div>
                <p className="form-hint">
                  Use one month of actual sales. Unit cost should include product cost, packaging, delivery, payment
                  fees, and returns where possible. Marketing, overheads, financing, and tax come later.
                </p>
                <div className="product-rows">
                  {data.products.map((p, i) => {
                    const unit = p.unitPrice - p.unitCost;
                    const rev = p.unitsSold * p.unitPrice;
                    return (
                      <div className="product-row" key={p.id}>
                        <div className="product-row-top">
                          <span className="product-num">#{i + 1}</span>
                          <strong>{p.name || "Untitled product"}</strong>
                          <span className={`unit-pill ${unit < 0 ? "bad" : "good"}`}>
                            {unit < 0 ? `Loses ${money(Math.abs(unit))}/unit` : `Makes ${money(unit)}/unit`}
                          </span>
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => removeProduct(p.id)}
                            disabled={data.products.length <= 1}
                            aria-label={`Remove ${p.name || "product"}`}
                            title="Remove product"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                        <div className="form-grid product-grid">
                          <label className="field">
                            <span>Name</span>
                            <input
                              value={p.name}
                              onChange={(e) => updateProduct(p.id, { name: e.target.value })}
                              placeholder="e.g. Handmade Panjabi"
                              maxLength={80}
                            />
                          </label>
                          <NumInput label="Units sold / month" value={p.unitsSold} onChange={(n) => updateProduct(p.id, { unitsSold: n })} />
                          <NumInput label="Price per unit" value={p.unitPrice} onChange={(n) => updateProduct(p.id, { unitPrice: n })} prefix={data.currency} />
                          <NumInput label="Unit cost" value={p.unitCost} onChange={(n) => updateProduct(p.id, { unitCost: n })} prefix={data.currency} />
                        </div>
                        <div className="product-row-foot">
                          <span>Revenue: <strong>{money(rev)}</strong></span>
                          <span>Gross profit: <strong className={rev - p.unitsSold * p.unitCost < 0 ? "neg" : ""}>{money(rev - p.unitsSold * p.unitCost)}</strong></span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="totals-bar">
                  <span>Total revenue <strong>{money(metrics.totalRevenue)}</strong></span>
                  <span>Gross profit <strong className={metrics.grossProfit < 0 ? "neg" : ""}>{money(metrics.grossProfit)}</strong></span>
                  <span>Gross margin <strong>{formatPct(metrics.grossMarginPct)}</strong></span>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="form-card glass">
                <h2><ReceiptText size={19} /> Monthly costs and cash</h2>
                <p className="form-hint">These are cash operating costs, not one-off purchases. Enter monthly amounts.</p>
                <div className="form-grid two">
                  <NumInput label="Payroll and salaries" value={data.overheads.payroll} onChange={(n) => patch({ overheads: { ...data.overheads, payroll: n } })} prefix={data.currency} hint="Include owner salary here if the business pays it." />
                  <NumInput label="Rent and utilities" value={data.overheads.rent} onChange={(n) => patch({ overheads: { ...data.overheads, rent: n } })} prefix={data.currency} />
                  <NumInput label="Software and subscriptions" value={data.overheads.software} onChange={(n) => patch({ overheads: { ...data.overheads, software: n } })} prefix={data.currency} />
                  <NumInput label="Other overheads" value={data.overheads.other} onChange={(n) => patch({ overheads: { ...data.overheads, other: n } })} prefix={data.currency} hint="Accounting, licences, insurance, repairs, etc." />
                  <NumInput label="Cash in the bank" value={data.cash.cashBalance} onChange={(n) => patch({ cash: { ...data.cash, cashBalance: n } })} prefix={data.currency} hint="Business cash available now." />
                  <NumInput label="Last month's revenue" value={data.cash.previousMonthRevenue} onChange={(n) => patch({ cash: { ...data.cash, previousMonthRevenue: n } })} prefix={data.currency} hint="Optional. Used to check growth." />
                  <NumInput label="Inventory value" value={data.workingCapital.inventory} onChange={(n) => patch({ workingCapital: { ...data.workingCapital, inventory: n } })} prefix={data.currency} hint="Stock you own today, at cost." />
                  <NumInput label="Receivables" value={data.workingCapital.receivables} onChange={(n) => patch({ workingCapital: { ...data.workingCapital, receivables: n } })} prefix={data.currency} hint="Money customers owe you." />
                  <NumInput label="Payables" value={data.workingCapital.payables} onChange={(n) => patch({ workingCapital: { ...data.workingCapital, payables: n } })} prefix={data.currency} hint="Money you owe suppliers." />
                  <NumInput label="Monthly revenue target" value={data.goals.monthlyRevenueTarget} onChange={(n) => patch({ goals: { ...data.goals, monthlyRevenueTarget: n } })} prefix={data.currency} hint="The number leadership expects this month." />
                  <NumInput label="Owner drawings" value={data.goals.ownerDrawings} onChange={(n) => patch({ goals: { ...data.goals, ownerDrawings: n } })} prefix={data.currency} hint="Cash the owner takes out each month." />
                </div>
                <div className="inline-insight">
                  <strong>Total monthly overheads: {money(metrics.overheadsTotal)}</strong>
                  <span>EBITDA today: {money(metrics.ebitda)} ({formatPct(metrics.ebitdaMarginPct)})</span>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="form-card glass">
                <h2><Landmark size={19} /> Financing, depreciation, and tax</h2>
                <p className="form-hint">
                  These turn EBITDA into real profit and cash. Leave at zero if the business has no loan, depreciation,
                  or tax to model.
                </p>
                <div className="form-grid two">
                  <NumInput label="Loan balance" value={data.finance.loanBalance} onChange={(n) => patch({ finance: { ...data.finance, loanBalance: n } })} prefix={data.currency} hint="Total business loan still owed." />
                  <NumInput label="Annual interest rate" value={data.finance.annualInterestRatePct} onChange={(n) => patch({ finance: { ...data.finance, annualInterestRatePct: n } })} suffix="%" step={0.1} hint="Monthly interest = loan balance × rate ÷ 12." />
                  <NumInput label="Monthly loan repayment" value={data.finance.monthlyLoanPayment} onChange={(n) => patch({ finance: { ...data.finance, monthlyLoanPayment: n } })} prefix={data.currency} hint="Total principal + interest paid each month." />
                  <NumInput label="Monthly depreciation" value={data.finance.monthlyDepreciation} onChange={(n) => patch({ finance: { ...data.finance, monthlyDepreciation: n } })} prefix={data.currency} hint="Non-cash expense for equipment, fit-out, vehicles, etc." />
                  <NumInput label="Tax rate on profit" value={data.finance.taxRatePct} onChange={(n) => patch({ finance: { ...data.finance, taxRatePct: n } })} suffix="%" step={0.5} hint="Applied only when profit before tax is positive." />
                  <NumInput label="Monthly capex" value={data.finance.monthlyCapex} onChange={(n) => patch({ finance: { ...data.finance, monthlyCapex: n } })} prefix={data.currency} hint="Equipment, fit-out, and software you buy each month. Reduces free cash flow." />
                  <NumInput label="Other monthly income" value={data.finance.otherMonthlyIncome} onChange={(n) => patch({ finance: { ...data.finance, otherMonthlyIncome: n } })} prefix={data.currency} hint="Rent received, grants, or other operating income." />
                </div>
                <div className="formula-preview">
                  <div><span>EBITDA</span><strong>{money(metrics.ebitda)}</strong></div>
                  <i>−</i>
                  <div><span>Depreciation</span><strong>{money(metrics.depreciation)}</strong></div>
                  <i>−</i>
                  <div><span>Interest</span><strong>{money(metrics.interest)}</strong></div>
                  <i>−</i>
                  <div><span>Tax</span><strong>{money(metrics.tax)}</strong></div>
                  <i>=</i>
                  <div className="highlight"><span>Net profit after tax</span><strong className={metrics.netProfit < 0 ? "neg" : ""}>{money(metrics.netProfit)}</strong></div>
                </div>
                {metrics.debtServiceCoverage !== null && (
                  <p className="form-note">
                    DSCR: <strong>{metrics.debtServiceCoverage.toFixed(2)}x</strong>{" "}
                    {metrics.debtServiceCoverage < 1 ? "— operating cash does not cover the loan repayment." : "— loan repayment is covered. Lenders often want 1.25x or more."}
                  </p>
                )}
              </div>
            )}

            {step === 5 && (
              <div className="form-card glass">
                <h2><Megaphone size={19} /> Marketing and customer funnel</h2>
                <p className="form-hint">
                  Use one month. Not sure about a number? Leave it at zero. Busyness will name the gap instead of
                  making one up.
                </p>
                <div className="form-grid two">
                  <NumInput label="Monthly marketing spend" value={data.marketing.monthlySpend} onChange={(n) => patch({ marketing: { ...data.marketing, monthlySpend: n } })} prefix={data.currency} hint="Ads, creators, agencies, tools, and promotions." />
                  <NumInput label="Website visitors / sessions" value={data.marketing.websiteVisitors} onChange={(n) => patch({ marketing: { ...data.marketing, websiteVisitors: n } })} hint="Monthly sessions is better than unique visitors." />
                  <NumInput label="Leads" value={data.marketing.leads} onChange={(n) => patch({ marketing: { ...data.marketing, leads: n } })} hint="Enquiries, calls, forms, DMs, trials." />
                  <NumInput label="New customers" value={data.marketing.newCustomers} onChange={(n) => patch({ marketing: { ...data.marketing, newCustomers: n } })} hint="First-time buyers this month." />
                  <NumInput label="Orders / transactions" value={data.marketing.orders} onChange={(n) => patch({ marketing: { ...data.marketing, orders: n } })} hint="Leave 0 to use total units sold as orders." />
                  <NumInput label="Returning customers" value={data.marketing.returningCustomers} onChange={(n) => patch({ marketing: { ...data.marketing, returningCustomers: n } })} hint="Buyers who bought before this month." />
                </div>
                <div className="inline-insight">
                  <strong>CAC: {metrics.marketing.cac === null ? "needs new customers + spend" : money(metrics.marketing.cac)}</strong>
                  <span>MER: {metrics.marketing.mer === null ? "needs marketing spend" : `${metrics.marketing.mer.toFixed(2)}x`}</span>
                  <span>Conversion: {formatPct(metrics.marketing.conversionRatePct)}</span>
                </div>
                <p className="form-note">
                  Your review is prepared now. Full findings unlock after payment. {data.contactEmail ? "The report email sends after payment is confirmed." : "Add a report email in Identity to receive the report after payment."}
                </p>
              </div>
            )}
          </motion.div>

          <div className="wizard-actions">
            <button type="button" className="btn btn-ghost" onClick={back} disabled={step === 0 || submitting}>
              <ArrowLeft size={16} /> Back
            </button>
            <span className="wizard-step-count">Step {step + 1} of {STEPS.length}</span>
            {step < STEPS.length - 1 ? (
              <button type="button" className="btn btn-primary" onClick={next}>
                Continue <ArrowRight size={16} />
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" onClick={finalSubmit} disabled={submitting}>
                {submitting ? (
                  <Spinner label="Running analysis…" />
                ) : (
                  <>
                    <Rocket size={17} /> {mode === "edit" ? "Update and re-analyse" : "Prepare my review"}
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <aside className="wizard-live">
          <div className="live-card glass">
            <div className="live-head">
              <span className="section-kicker"><Sparkles size={12} /> Live boardroom snapshot</span>
              <span className="live-business">{data.businessName || "Your business"}</span>
            </div>
            <div className="live-score-row">
              <div className="live-score">
                <strong>{metrics.healthScore}</strong>
                <span>/ 100</span>
              </div>
              <div>
                <div className={`pill pill-health score-${metrics.healthScore >= 80 ? "strong" : metrics.healthScore >= 60 ? "stable" : metrics.healthScore >= 40 ? "risk" : "critical"}`}>
                  {metrics.healthLabel}
                </div>
                <p className="live-score-note">Indicative score. The full report shows exactly why.</p>
              </div>
            </div>
            <div className="live-metrics">
              <div><span>Revenue</span><strong>{money(metrics.totalRevenue)}</strong></div>
              <div><span>Gross margin</span><strong>{formatPct(metrics.grossMarginPct)}</strong></div>
              <div><span>Net profit after tax</span><strong className={metrics.netProfit < 0 ? "neg" : ""}>{money(metrics.netProfit)}</strong></div>
              <div><span>Free cash flow</span><strong className={metrics.freeCashFlow < 0 ? "neg" : ""}>{money(metrics.freeCashFlow)}</strong></div>
              <div><span>Break-even revenue</span><strong>{metrics.breakEvenRevenue === null ? "—" : money(metrics.breakEvenRevenue)}</strong></div>
              <div><span>Cash runway</span><strong>{metrics.cashRunwayLabel}</strong></div>
            </div>
            <div className="live-products">
              <span className="live-subtitle">Product profit preview</span>
              {metrics.products.map((p) => (
                <div className="live-product" key={p.id}>
                  <span className="live-product-name">{p.name || "Untitled"}</span>
                  <span className={`live-product-val ${p.netProfit < 0 ? "neg" : ""}`}>
                    {p.unitsSold === 0 && p.revenue === 0 ? "No sales" : money(p.netProfit)}
                  </span>
                </div>
              ))}
            </div>
            {lossCount > 0 && (
              <div className="live-warning">
                {lossCount} product{lossCount > 1 ? "s" : ""} lose money after all allocated costs. The report will show the fix.
              </div>
            )}
            {warnings.length > 0 && (
              <div className="live-warning" role="status">
                <strong>Data quality:</strong> {warnings.length} check{warnings.length > 1 ? "s" : ""} need review.
                <ul className="dq-list">
                  {warnings.slice(0, 4).map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="live-foot">
              {meta?.aiReady
                ? "Senior analyst engine is on."
                : "Senior analyst engine is on. All planning runs on your own numbers."}
              {mode === "create" ? " Your full review unlocks after payment." : ""}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
