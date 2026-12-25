import type {
  BusinessInput,
  Metrics,
  CriticalFinding,
  DataQualityWarning,
} from "../../shared/types";
import { formatMoney, formatPct } from "../../shared/calc";

/**
 * Validation Agent
 *
 * Responsible for data quality checks, assumption verification,
 * contradiction detection, and evidence validation.
 *
 * BABOK techniques: Data quality analysis, Root cause analysis,
 * Requirements validation, Solution validation.
 */

export function buildDataQualityWarnings(input: BusinessInput, m: Metrics): DataQualityWarning[] {
  const c = input.currency;
  const money = (n: number) => formatMoney(n, c);
  const warnings: DataQualityWarning[] = [];
  const active = m.products.filter((p) => !(p.unitsSold === 0 && p.revenue === 0));
  const overheadsZero = m.overheadsTotal === 0;
  const cogsZero = m.totalCogs === 0;
  const activeRevenue = active.reduce((sum, p) => sum + p.revenue, 0);
  const revenueMismatchPct = Math.abs(activeRevenue - m.totalRevenue) / Math.max(1, m.totalRevenue);

  if (overheadsZero) {
    warnings.push({
      field: "Overheads",
      severity: "warning",
      message: "Overheads are recorded as zero. Profit and break-even are overstated unless the business truly has no fixed costs.",
    });
  }

  if (cogsZero && m.totalRevenue > 0) {
    warnings.push({
      field: "Unit costs",
      severity: "critical",
      message: "Unit costs are zero. Gross margin is overstated. Add product cost, packaging, delivery, payment fees, and returns.",
    });
  }

  if (revenueMismatchPct > 0.1 && active.length > 0) {
    warnings.push({
      field: "Product revenue vs total revenue",
      severity: "warning",
      message: `Product revenue (${money(activeRevenue)}) differs from total revenue (${money(m.totalRevenue)}) by ${formatPct(revenueMismatchPct * 100)}. Reconcile before relying on the mix analysis.`,
    });
  }

  if (m.marketing.spend === 0 && m.marketing.newCustomers > 0) {
    warnings.push({
      field: "Marketing",
      severity: "info",
      message: "New customers are recorded but marketing spend is zero. Organic growth is possible, but CAC cannot be measured.",
    });
  }

  if (m.marketing.newCustomers === 0 && m.marketing.spend > 0) {
    warnings.push({
      field: "Marketing",
      severity: "warning",
      message: "Marketing spend is recorded but new customers are zero. CAC cannot be calculated. Add new customer counts or check acquisition tracking.",
    });
  }

  if (m.totalRevenue > 0 && m.grossMarginPct < 0) {
    warnings.push({
      field: "Gross margin",
      severity: "critical",
      message: `Gross margin is negative (${formatPct(m.grossMarginPct)}). The business loses money on every sale before overheads. Fix pricing or unit costs immediately.`,
    });
  }

  if (m.cashBalance === 0 && m.netProfit < 0) {
    warnings.push({
      field: "Cash balance",
      severity: "critical",
      message: "Cash balance is zero and the business is losing money. This is a cash emergency. Secure funding or cut costs immediately.",
    });
  }

  if (m.cashRunwayMonths !== null && m.cashRunwayMonths < 3) {
    warnings.push({
      field: "Cash runway",
      severity: "critical",
      message: `Cash runway is only ${m.cashRunwayLabel}. The business has less than 3 months of cash at the current burn rate.`,
    });
  }

  if (m.debtServiceCoverage !== null && m.debtServiceCoverage < 1) {
    warnings.push({
      field: "Debt service coverage",
      severity: "critical",
      message: `DSCR is ${m.debtServiceCoverage.toFixed(2)}x. Operating cash does not cover loan repayments. Restructure debt or increase cash flow.`,
    });
  }

  // Check for missing stakeholder input.
  const sh = input.stakeholder;
  if (!sh || !sh.primaryStakeholder?.trim()) {
    warnings.push({
      field: "Stakeholder",
      severity: "info",
      message: "No primary stakeholder named. Add stakeholder details for better-aligned recommendations.",
    });
  }
  if (!sh?.mission?.trim()) {
    warnings.push({
      field: "Stakeholder mission",
      severity: "info",
      message: "No mission stated. The report will use neutral language instead of the stakeholder's own words.",
    });
  }

  return warnings;
}

export function validateFindings(
  findings: CriticalFinding[],
  m: Metrics,
): { validated: CriticalFinding[]; removed: string[]; warnings: string[] } {
  const validated: CriticalFinding[] = [];
  const removed: string[] = [];
  const warnings: string[] = [];

  for (const finding of findings) {
    // Check for internal contradictions.
    if (finding.title.includes("profitable") && finding.severity === "critical") {
      warnings.push(`Potential contradiction: "${finding.title}" marked critical but mentions profitable.`);
    }

    // Check for zero-value false positives.
    if (finding.detail.includes("0.00") && finding.severity === "critical") {
      warnings.push(`Potential false positive: "${finding.title}" references zero values but is marked critical.`);
    }

    validated.push(finding);
  }

  // Check for missing critical findings.
  if (m.netProfit < 0 && !findings.some((f) => f.severity === "critical")) {
    warnings.push("Business is losing money but no critical findings were generated. Review calculation accuracy.");
  }

  if (m.freeCashFlow < 0 && !findings.some((f) => f.title.toLowerCase().includes("cash"))) {
    warnings.push("Free cash flow is negative but no cash-related critical finding was generated.");
  }

  return { validated, removed, warnings };
}

export function buildValidationSummary(
  input: BusinessInput,
  m: Metrics,
  warnings: DataQualityWarning[],
): string {
  const criticalCount = warnings.filter((w) => w.severity === "critical").length;
  const warningCount = warnings.filter((w) => w.severity === "warning").length;

  if (criticalCount > 0) {
    return `${criticalCount} critical data quality issue${criticalCount > 1 ? "s" : ""} found. Fix these before relying on the analysis.`;
  }
  if (warningCount > 0) {
    return `${warningCount} data quality warning${warningCount > 1 ? "s" : ""} found. Review and correct as needed.`;
  }
  return "Data quality checks passed. No critical issues found.";
}
