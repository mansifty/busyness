import JSZip from "jszip";
import type { AnalysisReport, BusinessInput, Metrics } from "../shared/types";

function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // Prevent spreadsheet formula injection from user-entered names or AI-written text.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(rows: (string | number | null | undefined)[][]): string {
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export async function buildPowerBiPack(
  input: BusinessInput,
  metrics: Metrics,
  report: AnalysisReport,
): Promise<Uint8Array> {
  const zip = new JSZip();
  const cur = input.currency;
  const date = new Date().toISOString().slice(0, 10);

  zip.file(
    "01_kpis.csv",
    toCsv([
      ["KPI", "Value", "Unit", "Definition"],
      ["Revenue", metrics.totalRevenue, cur, "Sum of units sold x unit price"],
      ["COGS", metrics.totalCogs, cur, "Sum of units sold x unit cost"],
      ["Gross profit", metrics.grossProfit, cur, "Revenue - COGS"],
      ["Gross margin", metrics.grossMarginPct, "%", "Gross profit / Revenue"],
      ["Markup", metrics.markupPct ?? "", "%", "Gross profit / COGS"],
      ["Overheads", metrics.overheadsTotal, cur, "Payroll + rent + software + other"],
      ["Marketing spend", metrics.marketingSpend, cur, "Monthly marketing spend"],
      ["EBITDA", metrics.ebitda, cur, "Gross profit - overheads - marketing"],
      ["Depreciation", metrics.depreciation, cur, "Monthly non-cash depreciation"],
      ["EBIT", metrics.ebit, cur, "EBITDA - depreciation"],
      ["Interest", metrics.interest, cur, "Loan balance x annual rate / 12"],
      ["Taxable profit", metrics.taxableProfit, cur, "EBIT - interest"],
      ["Tax", metrics.tax, cur, "Taxable profit x tax rate when positive"],
      ["Net profit after tax", metrics.netProfit, cur, "Taxable profit - tax"],
      ["Net margin", metrics.netMarginPct, "%", "Net profit / Revenue"],
      ["Free cash flow", metrics.freeCashFlow, cur, "Net profit + depreciation - principal repaid"],
      ["Principal repaid", metrics.principalRepaid, cur, "Loan repayment - interest"],
      ["DSCR", metrics.debtServiceCoverage ?? "", "x", "(EBITDA - tax) / monthly loan repayment"],
      ["Interest cover", metrics.interestCoverage ?? "", "x", "EBIT / interest"],
      ["Break-even revenue", metrics.breakEvenRevenue ?? "", cur, "Total fixed costs / gross margin %"],
      ["Break-even gap", metrics.breakEvenGap, cur, "Break-even revenue - revenue"],
      ["Cash balance", metrics.cashBalance, cur, "Cash on hand"],
      ["Cash runway (months)", metrics.cashRunwayMonths ?? "", "months", "Cash / monthly negative free cash flow"],
      ["Health score", metrics.healthScore, "0-100", "Busyness health score"],
      ["CAC", metrics.marketing.cac ?? "", cur, "Marketing spend / new customers"],
      ["AOV", metrics.marketing.aov, cur, "Revenue / orders"],
      ["MER", metrics.marketing.mer ?? "", "x", "Total revenue / marketing spend"],
      ["Conversion rate", metrics.marketing.conversionRatePct, "%", "Orders / visitors"],
      ["Lead conversion", metrics.marketing.leadConversionPct, "%", "New customers / leads"],
      ["Visitors", metrics.marketing.visitors, "count", "Monthly website visitors or sessions"],
      ["Leads", metrics.marketing.leads, "count", "Monthly leads"],
      ["New customers", metrics.marketing.newCustomers, "count", "Monthly new customers"],
      ["Returning customers", metrics.marketing.returningCustomers, "count", "Monthly returning customers"],
      ["Orders", metrics.marketing.orders, "count", "Monthly orders"],
      ["Report source", report.source === "ai" ? "AI-enhanced" : "Built-in analyst engine", "", "Analysis engine used"],
      ["Generated at", report.generatedAt, "", "ISO timestamp"],
    ]),
  );

  zip.file(
    "02_products.csv",
    toCsv([
      [
        "Product",
        "Units sold",
        "Unit price",
        "Unit cost",
        "Unit profit",
        "Revenue",
        "COGS",
        "Gross profit",
        "Gross margin %",
        "Revenue share %",
        "Allocated overhead",
        "Allocated marketing",
        "Allocated depreciation",
        "Allocated interest",
        "Fully loaded pre-tax profit",
        "Fully loaded margin %",
        "Break-even units",
        "Status",
        "Verdict",
        "Action",
      ],
      ...metrics.products.map((p) => [
        p.name,
        p.unitsSold,
        p.unitPrice,
        p.unitCost,
        p.unitProfit,
        p.revenue,
        p.cogs,
        p.grossProfit,
        Number(p.grossMarginPct.toFixed(2)),
        Number(p.revenueSharePct.toFixed(2)),
        p.allocatedOverhead,
        p.allocatedMarketing,
        p.allocatedDepreciation,
        p.allocatedInterest,
        p.netProfit,
        Number(p.netMarginPct.toFixed(2)),
        p.breakEvenUnits ?? "",
        p.status,
        p.verdict,
        p.action,
      ]),
    ]),
  );

  zip.file(
    "03_profit_waterfall.csv",
    toCsv([
      ["Step", "Amount", "Currency"],
      ["Revenue", metrics.totalRevenue, cur],
      ["COGS", -metrics.totalCogs, cur],
      ["Gross profit", metrics.grossProfit, cur],
      ["Overheads", -metrics.overheadsTotal, cur],
      ["Marketing spend", -metrics.marketingSpend, cur],
      ["EBITDA", metrics.ebitda, cur],
      ["Depreciation", -metrics.depreciation, cur],
      ["EBIT", metrics.ebit, cur],
      ["Interest", -metrics.interest, cur],
      ["Taxable profit", metrics.taxableProfit, cur],
      ["Tax", -metrics.tax, cur],
      ["Net profit after tax", metrics.netProfit, cur],
    ]),
  );

  zip.file(
    "04_marketing_funnel.csv",
    toCsv([
      ["Stage", "Count", "Conversion to next step %"],
      ["Website visitors / sessions", metrics.marketing.visitors, metrics.marketing.conversionRatePct],
      ["Leads", metrics.marketing.leads, metrics.marketing.leadConversionPct],
      ["New customers", metrics.marketing.newCustomers, ""],
      ["Returning customers", metrics.marketing.returningCustomers, ""],
      ["Orders", metrics.marketing.orders, ""],
    ]),
  );

  zip.file(
    "05_deep_signals.csv",
    toCsv([
      ["Signal", "Severity", "Headline", "Detail"],
      ...report.deepSignals.map((s) => [s.title, s.severity, s.headline, s.detail]),
    ]),
  );

  zip.file(
    "06_actions.csv",
    toCsv([
      ["Horizon", "Action", "Detail", "Expected impact"],
      ...report.actionPlan.map((a) => [a.horizon, a.title, a.detail, a.expectedImpact]),
    ]),
  );

  zip.file(
    "07_critical_findings.csv",
    toCsv([
      ["Severity", "Finding", "Detail"],
      ...report.criticalFindings.map((f) => [f.severity, f.title, f.detail]),
    ]),
  );

  zip.file(
    "08_kpi_definitions.csv",
    toCsv([
      ["KPI", "Headline", "Formula", "Note"],
      ...report.kpiCorrections.map((k) => [k.kpi, k.headline, k.formula, k.note]),
    ]),
  );

  zip.file(
    "README.txt",
    `Busyness Power BI pack — ${input.businessName} (${date})

HOW TO USE IN POWER BI
1. Open Power BI Desktop.
2. Home > Get data > Text/CSV. Load 01_kpis.csv, 02_products.csv, 03_profit_waterfall.csv, 04_marketing_funnel.csv, 05_deep_signals.csv, 06_actions.csv.
3. In Model view, connect tables only if you add extra dimensions. For a single-page report, no relationships are required.
4. Recommended visuals:
   - KPI cards: Revenue, Gross margin, Net profit after tax, Free cash flow, Cash runway, CAC, MER.
   - Clustered bar: Product (axis) by Fully loaded pre-tax profit (value). Use conditional color: red for negative, green for positive.
   - Waterfall: Step by Amount from 03_profit_waterfall.csv.
   - Funnel: Stage by Count from 04_marketing_funnel.csv.
   - Table: Product, Revenue, Gross margin %, Fully loaded pre-tax profit, Status, Action.
   - Slicers: Product and Status from 02_products.csv.
5. Refresh: replace the CSVs after the next Busyness analysis and click Refresh.

DEFINITIONS
- Product profit is fully loaded and before tax. Overhead, marketing, depreciation, and interest are allocated by revenue share.
- Tax is applied only to positive taxable profit. Loss carry-forward is not modeled.
- DSCR is simplified: (EBITDA - tax) / monthly loan repayment. It excludes working-capital swings.
- MER (total revenue / total marketing spend) is not ROAS. True ROAS needs attributed revenue from each ad.
- Figures come from the data provided and are estimates for decision support, not audited accounts.

Generated by Busyness for ${input.businessName}.`,
  );

  return zip.generateAsync({ type: "uint8array" });
}
