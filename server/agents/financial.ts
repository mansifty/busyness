import type {
  BusinessInput,
  Metrics,
  DeepSignal,
  CriticalFinding,
  KpiCorrection,
  ProductVerdict,
} from "../../shared/types";
import { formatMoney, formatPct, formatMultiple } from "../../shared/calc";

/**
 * Financial Agent
 *
 * Responsible for financial analysis, deep signal detection,
 * money leakage detection, KPI corrections, and product verdicts.
 *
 * BABOK techniques: Financial analysis, Root cause analysis,
 * Decision analysis, Gap analysis.
 */

export function buildDeepSignals(input: BusinessInput, m: Metrics): DeepSignal[] {
  const c = input.currency;
  const money = (n: number) => formatMoney(n, c);
  const signals: DeepSignal[] = [];
  const totalUnits = input.products.reduce((sum, p) => sum + p.unitsSold, 0);
  const avgUnitProfit = totalUnits > 0 ? m.grossProfit / totalUnits : 0;
  const positive = m.products.filter((p) => p.netProfit > 0);
  const positiveProfit = positive.reduce((sum, p) => sum + p.netProfit, 0);
  const hero = [...positive].sort((a, b) => b.netProfit - a.netProfit)[0];
  const lossProducts = m.products.filter((p) => p.netProfit < -0.005);
  const totalLeak = Math.abs(lossProducts.reduce((sum, p) => sum + p.netProfit, 0));

  if (hero && positiveProfit > 0) {
    const share = (hero.netProfit / positiveProfit) * 100;
    if (share >= 60) {
      const shock = hero.netProfit * 0.2;
      signals.push({
        title: "Profit concentration risk",
        headline: `${hero.name} produces ${formatPct(share)} of product profit`,
        detail: `If ${hero.name} loses just 20% of its profit (${money(shock)}), company pre-tax profit moves from ${money(m.taxableProfit)} to ${money(m.taxableProfit - shock)}. Do not let one product carry the whole business without a backup plan.`,
        severity: share >= 80 ? "critical" : "warning",
      });
    }
  }

  if (lossProducts.length > 0 && positiveProfit > 0) {
    signals.push({
      title: "Winners are funding the losers",
      headline: `${money(totalLeak)} a month is leaking from ${lossProducts.length} product${lossProducts.length > 1 ? "s" : ""}`,
      detail: `Profitable products generate ${money(positiveProfit)}. Loss-making products take ${money(totalLeak)} back out, leaving ${money(m.taxableProfit)} before tax. Fixing the worst offer is usually faster than finding new customers.`,
      severity: totalLeak > positiveProfit * 0.3 ? "critical" : "warning",
    });
  }

  if (avgUnitProfit > 0 && totalUnits > 0) {
    const onePct = m.totalRevenue * 0.01;
    const extraUnits = onePct / avgUnitProfit;
    const extraUnitsPct = (extraUnits / totalUnits) * 100;
    signals.push({
      title: "Price leverage",
      headline: `A 1% price rise adds ${money(onePct)} to operating profit`,
      detail: `If volume holds, you would need about ${formatPct(extraUnitsPct)} more units to earn the same amount from volume alone. Test price on the hero product before buying more traffic.`,
      severity: "opportunity",
    });
  }

  if (m.breakEvenRevenue !== null && m.breakEvenGap > 0 && avgUnitProfit > 0 && totalUnits > 0) {
    const extraUnits = m.breakEvenGap / avgUnitProfit;
    signals.push({
      title: "Break-even gap in units",
      headline: `You need about ${Math.ceil(extraUnits)} more units a month to break even`,
      detail: `That is ${formatPct((extraUnits / totalUnits) * 100)} more volume at the current mix, or ${money(m.breakEvenGap)} more revenue without price changes. Raising price or cutting a loss product needs far less effort.`,
      severity: (extraUnits / totalUnits) * 100 > 40 ? "critical" : "warning",
    });
  }

  if (m.netProfit > 0 && m.freeCashFlow < 0) {
    signals.push({
      title: "Profit is not turning into cash",
      headline: `Net profit is ${money(m.netProfit)}, but free cash flow is ${money(m.freeCashFlow)}`,
      detail: `After adding back depreciation (${money(m.depreciation)}) and paying loan principal (${money(m.principalRepaid)}), cash falls. You can be profitable on paper and still run short of cash. Cash covers ${m.cashRunwayLabel} at this rate.`,
      severity: "critical",
    });
  } else if (m.netProfit < 0 && m.freeCashFlow > 0) {
    signals.push({
      title: "Paper loss, positive cash",
      headline: `The business shows a ${money(Math.abs(m.netProfit))} loss but generates ${money(m.freeCashFlow)} free cash flow`,
      detail: `Depreciation of ${money(m.depreciation)} is a non-cash expense. Before cutting jobs or panicking, separate accounting loss from cash loss. The operating loss before depreciation is ${money(m.ebitda)}.`,
      severity: "opportunity",
    });
  }

  const mk = m.marketing;
  if (
    mk.cac !== null &&
    mk.estimatedGrossProfitPerNewCustomer !== null &&
    mk.estimatedGrossProfitPerNewCustomer > 0 &&
    mk.cac > mk.estimatedGrossProfitPerNewCustomer
  ) {
    const gap = mk.cac - mk.estimatedGrossProfitPerNewCustomer;
    const repeats = Math.ceil(gap / mk.estimatedGrossProfitPerNewCustomer);
    signals.push({
      title: "CAC payback gap",
      headline: `Each new customer starts ${money(gap)} in the red`,
      detail: `A new customer costs ${money(mk.cac)}. The first order brings about ${money(mk.estimatedGrossProfitPerNewCustomer)} of gross profit. At the same order value, you need about ${repeats} repeat order${repeats > 1 ? "s" : ""} just to recover the gap. If repeat rate is low, cut CAC or raise order value.`,
      severity: "warning",
    });
  }

  if (m.depreciation + m.interest > 0 && m.grossProfit > 0) {
    const drag = ((m.depreciation + m.interest) / m.grossProfit) * 100;
    signals.push({
      title: "Financing and asset drag",
      headline: `Depreciation and interest absorb ${formatPct(drag)} of gross profit`,
      detail: `Interest is ${money(m.interest)} a month and depreciation is ${money(m.depreciation)}. ${m.debtServiceCoverage !== null ? `Loan repayment cover (DSCR) is ${formatMultiple(m.debtServiceCoverage)}.` : "No monthly loan repayment is recorded."} ${m.interestCoverage !== null ? `Interest cover is ${formatMultiple(m.interestCoverage)}.` : ""}`.trim(),
      severity:
        m.debtServiceCoverage !== null && m.debtServiceCoverage < 1
          ? "critical"
          : m.interestCoverage !== null && m.interestCoverage < 1.5
            ? "warning"
            : "opportunity",
    });
  }

  if (m.taxableProfit > 0 && m.totalCogs > 0) {
    const shock = m.totalCogs * 0.05;
    signals.push({
      title: "Supplier cost shock",
      headline: `A 5% cost rise would erase ${formatPct((shock / m.taxableProfit) * 100)} of pre-tax profit`,
      detail: `That is ${money(shock)} a month. A 1% price rise adds ${money(m.totalRevenue * 0.01)} if volume holds. Know your price buffer before a supplier asks for more.`,
      severity: (shock / m.taxableProfit) * 100 > 50 ? "warning" : "opportunity",
    });
  }

  if (m.revenueGrowthPct !== null && m.revenueGrowthPct > 0 && m.netProfit < 0) {
    signals.push({
      title: "Growth is hiding a loss",
      headline: `Revenue is up ${formatPct(m.revenueGrowthPct)} while the business loses ${money(Math.abs(m.netProfit))} after tax`,
      detail: `More sales at the current margin make the problem bigger. Fix price, product mix, or cost before adding fuel to the funnel.`,
      severity: "critical",
    });
  }

  if (m.netWorkingCapital > 0 && (m.cashBalance === 0 || m.netWorkingCapital > m.cashBalance * 0.6)) {
    signals.push({
      title: "Cash is trapped in working capital",
      headline: `${money(m.netWorkingCapital)} is tied up in inventory and receivables`,
      detail: `Inventory is ${money(input.workingCapital.inventory)} and receivables are ${money(input.workingCapital.receivables)}, partly funded by ${money(input.workingCapital.payables)} of payables. Cash in the bank is ${money(m.cashBalance)}. Collect receivables faster and cut slow stock before borrowing more.`,
      severity: m.netWorkingCapital > Math.max(m.cashBalance, 1) ? "warning" : "opportunity",
    });
  }

  if (m.ownerDrawings > 0) {
    const cover = m.ownerPayCoverage;
    if (cover !== null && cover < 1) {
      signals.push({
        title: "Owner pay is not covered",
        headline: `Drawings of ${money(m.ownerDrawings)} are higher than free cash flow of ${money(m.freeCashFlow)}`,
        detail: `Owner drawings cover ${formatMultiple(cover)} of the free cash flow left after loan principal and capex. The business needs ${money(Math.abs(m.freeCashFlow - m.ownerDrawings))} more free cash flow a month, or lower drawings, to pay the owner without draining reserves.`,
        severity: cover < 0.5 ? "critical" : "warning",
      });
    } else if (cover !== null) {
      signals.push({
        title: "Owner pay is covered",
        headline: `Free cash flow covers owner drawings ${formatMultiple(cover)} times over`,
        detail: `Drawings are ${money(m.ownerDrawings)} a month. Free cash flow after loan principal and capex is ${money(m.freeCashFlow)}. Keep a cash buffer before raising drawings further.`,
        severity: "good",
      });
    }
  }

  if (m.revenueTarget > 0 && m.revenueTargetGap > 0) {
    const extraUnits = avgUnitProfit > 0 ? m.revenueTargetGap / avgUnitProfit : null;
    signals.push({
      title: "Revenue target gap",
      headline: `${money(m.revenueTargetGap)} a month short of the ${money(m.revenueTarget)} target`,
      detail: `Revenue is at ${formatPct(100 - (m.revenueTargetGapPct ?? 0))} of the target. ${extraUnits !== null ? `At the current unit margin you need about ${Math.ceil(extraUnits)} more units a month, unless you raise price or fix loss-making offers first.` : "Fix gross margin before chasing the volume target."}`,
      severity: (m.revenueTargetGapPct ?? 0) > 40 ? "warning" : "opportunity",
    });
  }

  if (m.cacPaybackMonths !== null && m.cacPaybackMonths > 2) {
    signals.push({
      title: "Slow CAC payback",
      headline: `A new customer takes ${m.cacPaybackMonths.toFixed(1)} first orders to repay CAC`,
      detail: `CAC is ${money(mk.cac ?? 0)} and first-order gross profit is about ${money(mk.estimatedGrossProfitPerNewCustomer ?? 0)}. If returning customers are few, raise order value, improve margin, or cut acquisition cost.`,
      severity: m.cacPaybackMonths > 4 ? "warning" : "opportunity",
    });
  }

  const rank: Record<DeepSignal["severity"], number> = { critical: 0, warning: 1, opportunity: 2, good: 3 };
  return signals.sort((a, b) => rank[a.severity] - rank[b.severity]).slice(0, 8);
}

export function buildFinancialFindings(input: BusinessInput, m: Metrics): CriticalFinding[] {
  const c = input.currency;
  const money = (n: number) => formatMoney(n, c);
  const findings: CriticalFinding[] = [];
  const active = m.products.filter((p) => !(p.unitsSold === 0 && p.revenue === 0));
  const lossProducts = m.products.filter((p) => p.netProfit < -0.005);
  const grossLoss = m.products.filter((p) => p.status === "gross-loss");
  const totalLeak = Math.abs(lossProducts.reduce((sum, p) => sum + p.netProfit, 0));
  const lossCount = lossProducts.length;
  const worstProduct = [...m.products].sort((a, b) => a.netProfit - b.netProfit)[0];
  const overheadsZero = m.overheadsTotal === 0;
  const cogsZero = m.totalCogs === 0;

  for (const p of grossLoss) {
    findings.push({
      title: `Stop the per-sale loss on ${p.name}`,
      detail: `Every sale loses ${money(Math.abs(p.unitProfit))} before fixed costs. Price ${money(p.unitPrice)} against unit cost ${money(p.unitCost)}. ${p.action}`,
      severity: "critical",
    });
  }

  if (m.netProfit < 0) {
    findings.push({
      title: `The business loses ${money(Math.abs(m.netProfit))} a month after tax`,
      detail: `Revenue of ${money(m.totalRevenue)} leaves ${money(m.ebitda)} EBITDA, then ${money(m.depreciation)} depreciation and ${money(m.interest)} interest create a ${money(m.taxableProfit)} pre-tax result.`,
      severity: m.cashRunwayMonths !== null && m.cashRunwayMonths < 3 ? "critical" : "warning",
    });
  }

  if (m.netProfit > 0 && m.freeCashFlow < 0) {
    findings.push({
      title: "Profit is not turning into cash",
      detail: `Net profit is ${money(m.netProfit)}, but free cash flow is ${money(m.freeCashFlow)} after ${money(m.principalRepaid)} of loan principal. Cash covers ${m.cashRunwayLabel}.`,
      severity: "critical",
    });
  }

  if (m.debtServiceCoverage !== null && m.debtServiceCoverage < 1) {
    findings.push({
      title: "Loan repayment is not covered",
      detail: `Monthly loan repayment is ${money(m.monthlyLoanPayment)}, while EBITDA after tax is only ${money(m.ebitda - m.tax)}. DSCR is ${formatMultiple(m.debtServiceCoverage)}. You need ${money(m.monthlyLoanPayment - (m.ebitda - m.tax))} more cash or a repayment restructure.`,
      severity: "critical",
    });
  } else if (m.interestCoverage !== null && m.interestCoverage < 1.5) {
    findings.push({
      title: "Interest cover is thin",
      detail: `EBIT of ${money(m.ebit)} covers interest of ${money(m.interest)} only ${formatMultiple(m.interestCoverage)} times. A small profit drop makes lenders nervous.`,
      severity: "warning",
    });
  }

  if (lossCount > 0 && grossLoss.length === 0) {
    findings.push({
      title: `${lossCount} product${lossCount > 1 ? "s lose" : " loses"} money after full costs`,
      detail: lossProducts.map((p) => `${p.name}: ${money(p.netProfit)} a month`).join("; ") + `. Total leak: ${money(totalLeak)} a month.`,
      severity: totalLeak > Math.max(1, Math.abs(m.taxableProfit)) * 0.25 ? "critical" : "warning",
    });
  }

  if (m.breakEvenRevenue !== null && m.breakEvenGap > 0) {
    findings.push({
      title: `Revenue is ${money(m.breakEvenGap)} below break-even`,
      detail: `At the current gross margin of ${formatPct(m.grossMarginPct)}, fixed costs of ${money(m.totalFixedCosts)} need ${money(m.breakEvenRevenue)} in revenue.`,
      severity: "warning",
    });
  }

  const mk = m.marketing;
  if (mk.spend > 0 && mk.mer !== null && mk.mer < 3) {
    findings.push({
      title: `Marketing returns ${formatMultiple(mk.mer)} in total revenue per unit of spend`,
      detail: `Monthly marketing spend is ${money(mk.spend)}, or ${formatPct(mk.pctOfRevenue)} of revenue. The revenue-to-spend ratio (MER) is ${formatMultiple(mk.mer)}. Below 3x, a low-margin business usually cannot afford the spend.`,
      severity: mk.mer < 1.5 ? "critical" : "warning",
    });
  }
  if (mk.cac !== null && mk.paybackOnFirstOrder === false && mk.estimatedGrossProfitPerNewCustomer !== null) {
    findings.push({
      title: "A new customer does not pay back on the first order",
      detail: `CAC is ${money(mk.cac)}. First-order gross profit is about ${money(mk.estimatedGrossProfitPerNewCustomer)}. Either raise order value, improve margin, lower CAC, or prove repeat purchases.`,
      severity: "warning",
    });
  }

  if (overheadsZero) {
    findings.push({
      title: "Overheads are recorded as zero",
      detail: "Payroll, rent, software, and other fixed costs are all zero. If that is not true, profit is overstated and break-even is too low.",
      severity: "warning",
    });
  }
  if (cogsZero && m.totalRevenue > 0) {
    findings.push({
      title: "Unit costs are recorded as zero",
      detail: "COGS is zero. Add product cost, packaging, delivery, payment fees, and returns to avoid a false profit.",
      severity: "warning",
    });
  }

  if (m.netProfit >= 0 && m.freeCashFlow >= 0 && lossCount === 0 && !overheadsZero) {
    findings.push({
      title: "The core business is profitable and cash-positive",
      detail: `Net profit is ${money(m.netProfit)} and free cash flow is ${money(m.freeCashFlow)}. Protect the margin and scale only what pays back.`,
      severity: "good",
    });
  }
  if (m.profitableRevenueSharePct >= 85 && active.length > 1) {
    findings.push({
      title: `${formatPct(m.profitableRevenueSharePct)} of revenue comes from profitable products`,
      detail: `That is a strong profit mix. Keep reviewing the remaining ${100 - m.profitableRevenueSharePct > 0 ? formatPct(100 - m.profitableRevenueSharePct) : "0%"} carefully.`,
      severity: "good",
    });
  }

  const severityRank = { critical: 0, warning: 1, good: 2 } as const;
  findings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  return findings;
}

export function buildKpiCorrections(input: BusinessInput, m: Metrics): KpiCorrection[] {
  const c = input.currency;
  const money = (n: number) => formatMoney(n, c);
  const mk = m.marketing;
  const corrections: KpiCorrection[] = [];

  corrections.push({
    kpi: "Gross margin vs markup",
    headline: `Gross margin is ${formatPct(m.grossMarginPct)}${m.markupPct !== null ? `, not ${formatPct(m.markupPct)} markup` : ""}.`,
    formula: "Gross margin = (Revenue − COGS) ÷ Revenue. Markup = Gross profit ÷ COGS.",
    note: "Use margin for pricing and break-even. Markup is based on cost and makes the same profit look bigger.",
  });

  corrections.push({
    kpi: "EBITDA vs net profit",
    headline: `EBITDA is ${money(m.ebitda)}. Net profit after tax is ${money(m.netProfit)}.`,
    formula: "EBITDA = Gross profit − overheads − marketing. Net profit = EBITDA − depreciation − interest − tax.",
    note: `Depreciation (${money(m.depreciation)}), interest (${money(m.interest)}), and tax (${money(m.tax)}) are real costs. Do not present EBITDA as take-home profit.`,
  });

  corrections.push({
    kpi: "Break-even revenue",
    headline: m.breakEvenRevenue === null ? "Break-even cannot be calculated until gross margin is positive." : `Break-even revenue is ${money(m.breakEvenRevenue)} a month.`,
    formula: "Break-even revenue = (Overheads + marketing + depreciation + interest) ÷ gross margin %.",
    note: m.breakEvenRevenue === null ? "Fix the negative gross margin first." : m.breakEvenGap > 0 ? `You are ${money(m.breakEvenGap)} below it today. Each ${money(100)} of extra revenue at the current margin contributes ${money(m.grossMarginPct)} to fixed costs.` : `You are ${money(Math.abs(m.breakEvenGap))} above it today.`,
  });

  corrections.push({
    kpi: "Free cash flow and runway",
    headline: `Free cash flow is ${money(m.freeCashFlow)} a month. Cash runway: ${m.cashRunwayLabel}.`,
    formula: "Free cash flow = Net profit + depreciation − loan principal repaid. Runway = Cash ÷ monthly cash burn.",
    note: `Loan repayment is ${money(m.monthlyLoanPayment)}; interest is ${money(m.interest)} and principal is ${money(m.principalRepaid)}. Profit and cash are not the same.`,
  });

  if (m.monthlyLoanPayment > 0) {
    corrections.push({
      kpi: "Debt service cover (DSCR)",
      headline: `DSCR is ${formatMultiple(m.debtServiceCoverage)}${m.interestCoverage !== null ? `; interest cover is ${formatMultiple(m.interestCoverage)}` : ""}.`,
      formula: "DSCR = (EBITDA − tax) ÷ monthly loan repayment. Interest cover = EBIT ÷ interest.",
      note: "Lenders want DSCR above 1.25x. Below 1.0x, operating cash does not cover the loan payment. This is a simplified DSCR and excludes working-capital swings.",
    });
  }

  corrections.push({
    kpi: "Customer acquisition cost (CAC)",
    headline: mk.cac === null ? "CAC cannot be measured yet." : `CAC is ${money(mk.cac)} per new customer.`,
    formula: "CAC = Sales and marketing spend ÷ new customers acquired.",
    note: mk.cac === null ? "Add marketing spend and new customers to measure it." : mk.estimatedGrossProfitPerNewCustomer !== null ? `A first order brings about ${money(mk.estimatedGrossProfitPerNewCustomer)} of gross profit. ${mk.cac <= mk.estimatedGrossProfitPerNewCustomer ? "The first order covers CAC." : "The first order does not cover CAC. Repeat orders or a lower CAC are needed."}` : "Add orders and revenue to compare CAC with first-order gross profit.",
  });

  corrections.push({
    kpi: "MER vs ROAS",
    headline: mk.spend > 0 && mk.mer !== null ? `Marketing efficiency ratio (MER) is ${formatMultiple(mk.mer)}. That is not true ROAS.` : "No marketing spend is recorded, so MER and ROAS cannot be measured.",
    formula: "MER = total revenue ÷ total marketing spend. True ROAS = revenue attributed to ads ÷ ad spend.",
    note: "You gave total revenue, not revenue attributed to specific ads. Report MER honestly and add campaign tracking before you claim a ROAS.",
  });

  corrections.push({
    kpi: "Conversion, AOV, and lead follow-up",
    headline: `AOV is ${money(mk.aov)}. Visitor-to-order conversion is ${formatPct(mk.conversionRatePct)}. Lead-to-customer rate is ${formatPct(mk.leadConversionPct)}.`,
    formula: "AOV = Revenue ÷ orders. Conversion rate = orders ÷ sessions (or visitors). Lead conversion = new customers ÷ leads.",
    note: input.marketing.orders === 0 ? "Orders were not provided, so total units sold were used as orders. Add real order counts for a cleaner funnel." : "Use sessions rather than only visitors for conversion. Check the funnel weekly: visitors → leads → customers → repeat buyers.",
  });

  return corrections;
}

export function buildProductVerdicts(m: Metrics): ProductVerdict[] {
  return m.products
    .slice()
    .sort((a, b) => a.netProfit - b.netProfit)
    .map((p) => ({
      productId: p.id,
      name: p.name,
      verdict: p.verdict,
      action: p.action,
      severity: p.status === "gross-loss" || p.status === "net-loss" ? "critical" : p.status === "thin" ? "warning" : "good",
    }));
}
