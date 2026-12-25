import {
  currencySymbol,
  withInputDefaults,
  type BusinessInput,
  type Metrics,
  type ProductMetrics,
} from "./types";

function pct(part: number, whole: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return 0;
  return (part / whole) * 100;
}

export function formatMoney(value: number, currency: string, compact = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const symbol = currencySymbol(currency);
  if (compact) {
    if (abs >= 1_000_000_000) return `${sign}${symbol}${(abs / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 10_000) return `${sign}${symbol}${(abs / 1_000).toFixed(1)}K`;
  }
  return `${sign}${symbol}${new Intl.NumberFormat("en-US", { maximumFractionDigits: abs < 100 ? 2 : 0 }).format(abs)}`;
}

export function formatPct(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value >= 0 ? "" : "-"}${Math.abs(value).toFixed(digits)}%`;
}

export function formatMultiple(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}x`;
}

/**
 * Real accounting logic used by both the server and the browser simulator.
 *
 * Income statement:
 *   Revenue - COGS = Gross profit
 *   Gross profit - payroll/rent/software/other - marketing = EBITDA
 *   EBITDA - depreciation = EBIT
 *   EBIT - interest = Profit before tax
 *   Profit before tax - tax = Net profit (after tax)
 *
 * Cash:
 *   Free cash flow = Net profit + depreciation - principal repaid
 *   Principal repaid = monthly loan repayment - interest (never below zero)
 *
 * Product profit is fully loaded and pre-tax:
 *   Gross profit - allocated overhead - allocated marketing
 *   - allocated depreciation - allocated interest.
 *   Overheads, marketing, depreciation and interest are allocated by revenue share.
 */
export function computeMetrics(rawInput: BusinessInput): Metrics {
  const input = withInputDefaults(rawInput);
  const totalRevenue = input.products.reduce((sum, p) => sum + p.unitsSold * p.unitPrice, 0);
  const totalCogs = input.products.reduce((sum, p) => sum + p.unitsSold * p.unitCost, 0);
  const grossProfit = totalRevenue - totalCogs;
  const grossMarginPct = pct(grossProfit, totalRevenue);
  const markupPct = totalCogs > 0 ? (grossProfit / totalCogs) * 100 : null;

  const overheadsTotal =
    input.overheads.payroll + input.overheads.rent + input.overheads.software + input.overheads.other;
  const marketingSpend = input.marketing.monthlySpend;
  const operatingCosts = overheadsTotal + marketingSpend;

  const depreciation = input.finance.monthlyDepreciation;
  const interest =
    input.finance.loanBalance > 0 && input.finance.annualInterestRatePct > 0
      ? (input.finance.loanBalance * input.finance.annualInterestRatePct) / 100 / 12
      : 0;
  const totalFixedCosts = operatingCosts + depreciation + interest;
  const otherMonthlyIncome = input.finance.otherMonthlyIncome;
  const monthlyCapex = input.finance.monthlyCapex;

  const ebitda = grossProfit - operatingCosts + otherMonthlyIncome;
  const ebit = ebitda - depreciation;
  const taxableProfit = ebit - interest;
  const tax = input.finance.taxRatePct > 0 ? Math.max(0, taxableProfit) * (input.finance.taxRatePct / 100) : 0;
  const netProfit = taxableProfit - tax;
  const netMarginPct = pct(netProfit, totalRevenue);
  const ebitdaMarginPct = pct(ebitda, totalRevenue);
  const ebitMarginPct = pct(ebit, totalRevenue);

  const interestCoverage = interest > 0 ? ebit / interest : null;
  const principalRepaid =
    input.finance.monthlyLoanPayment > 0 ? Math.max(0, input.finance.monthlyLoanPayment - interest) : 0;
  const freeCashFlow = netProfit + depreciation - principalRepaid - monthlyCapex;
  const netWorkingCapital = input.workingCapital.inventory + input.workingCapital.receivables - input.workingCapital.payables;
  const ownerDrawings = input.goals.ownerDrawings;
  const ownerPayCoverage = ownerDrawings > 0 ? freeCashFlow / ownerDrawings : null;
  const revenueTarget = input.goals.monthlyRevenueTarget;
  const revenueTargetGap = revenueTarget > 0 ? revenueTarget - totalRevenue : 0;
  const revenueTargetGapPct = revenueTarget > 0 ? pct(revenueTargetGap, revenueTarget) : null;
  const debtServiceCoverage =
    input.finance.monthlyLoanPayment > 0 ? (ebitda - tax) / input.finance.monthlyLoanPayment : null;
  const netDebt = input.finance.loanBalance - input.cash.cashBalance;

  const breakEvenRevenue = grossProfit > 0 ? totalFixedCosts / (grossProfit / totalRevenue) : null;
  const breakEvenGap = breakEvenRevenue !== null ? breakEvenRevenue - totalRevenue : 0;

  let cashRunwayMonths: number | null = null;
  let cashRunwayLabel = "Cash positive";
  if (freeCashFlow < 0) {
    cashRunwayMonths = input.cash.cashBalance <= 0 ? 0 : input.cash.cashBalance / -freeCashFlow;
    cashRunwayLabel = `${cashRunwayMonths.toFixed(1)} months`;
  } else if (freeCashFlow === 0) {
    cashRunwayLabel = "Break-even cash";
  }

  const previousMonthRevenue =
    input.cash.previousMonthRevenue > 0 ? input.cash.previousMonthRevenue : null;
  const revenueGrowthPct =
    previousMonthRevenue !== null && previousMonthRevenue > 0
      ? ((totalRevenue - previousMonthRevenue) / previousMonthRevenue) * 100
      : null;

  const products: ProductMetrics[] = input.products.map((p) => {
    const revenue = p.unitsSold * p.unitPrice;
    const cogs = p.unitsSold * p.unitCost;
    const grossProfitProduct = revenue - cogs;
    const grossMarginProduct = pct(grossProfitProduct, revenue);
    const unitProfit = p.unitPrice - p.unitCost;
    const revenueSharePct = pct(revenue, totalRevenue);
    const share = revenueSharePct / 100;
    const allocatedOverhead = overheadsTotal * share;
    const allocatedMarketing = marketingSpend * share;
    const allocatedDepreciation = depreciation * share;
    const allocatedInterest = interest * share;
    const allocatedFixedCosts =
      allocatedOverhead + allocatedMarketing + allocatedDepreciation + allocatedInterest;
    const netProfitProduct = grossProfitProduct - allocatedFixedCosts;
    const netMarginProduct = pct(netProfitProduct, revenue);
    const breakEvenUnits = unitProfit > 0 ? Math.ceil(allocatedFixedCosts / unitProfit) : null;
    const targetUnits = breakEvenUnits;
    const targetPrice =
      p.unitsSold > 0 ? Math.ceil(((cogs + allocatedFixedCosts) / p.unitsSold) * 100) / 100 : null;

    let status: ProductMetrics["status"];
    if (grossProfitProduct < 0) status = "gross-loss";
    else if (netProfitProduct < -0.005) status = "net-loss";
    else if (netMarginProduct < 5) status = "thin";
    else status = "healthy";

    const currency = input.currency;
    const money = (n: number) => formatMoney(n, currency);

    let verdict = "";
    let action = "";

    if (status === "thin" && p.unitsSold === 0 && revenue === 0) {
      verdict = "No sales are recorded for this item this month.";
      action = "Confirm whether it is inactive, new, or missing from your sales data.";
    } else if (status === "gross-loss") {
      verdict = `Loses ${money(Math.abs(unitProfit))} on every sale. The price (${money(p.unitPrice)}) is below the unit cost (${money(p.unitCost)}).`;
      action = `Raise the price above ${money(p.unitCost)} immediately. To cover its full share of overhead, marketing, depreciation, and interest, charge at least ${money(targetPrice ?? p.unitPrice)} per unit or cut unit cost. If neither is possible, pause this product.`;
    } else if (status === "net-loss") {
      verdict = `Makes ${money(unitProfit)} per unit before fixed costs, but loses ${money(Math.abs(netProfitProduct))} a month after its share of overhead (${money(allocatedOverhead)}), marketing (${money(allocatedMarketing)}), depreciation (${money(allocatedDepreciation)}), and interest (${money(allocatedInterest)}). This is before tax.`;
      action =
        targetPrice !== null
          ? `Raise the price from ${money(p.unitPrice)} to about ${money(targetPrice)} (${formatPct(pct(targetPrice - p.unitPrice, p.unitPrice))}) or sell at least ${targetUnits ?? "more"} units to cover its full share. Pause paid promotion for it until the unit margin improves.`
          : "Set a price that covers unit cost, overhead, marketing, financing, and depreciation before selling more.";
    } else if (status === "thin") {
      verdict = `Profitable, but thin: fully loaded pre-tax margin is ${formatPct(netMarginProduct)}. A small cost or interest increase can turn it into a loss.`;
      action = "Protect the margin before pushing more volume. Check delivery, payment fees, returns, and discounting.";
    } else {
      verdict = `Profitable after all allocated costs: ${money(netProfitProduct)} a month, a ${formatPct(netMarginProduct)} fully loaded pre-tax margin.`;
      action = "Protect this product. Make it the center of the offer and use it to fund growth.";
    }

    return {
      id: p.id,
      name: p.name,
      unitsSold: p.unitsSold,
      unitPrice: p.unitPrice,
      unitCost: p.unitCost,
      revenue,
      cogs,
      grossProfit: grossProfitProduct,
      grossMarginPct: grossMarginProduct,
      unitProfit,
      revenueSharePct,
      allocatedOverhead,
      allocatedMarketing,
      allocatedDepreciation,
      allocatedInterest,
      allocatedFixedCosts,
      netProfit: netProfitProduct,
      netMarginPct: netMarginProduct,
      breakEvenUnits,
      maxLossPerUnit: unitProfit < 0 ? -unitProfit : 0,
      status,
      verdict,
      action,
      targetPrice: status === "healthy" || status === "thin" ? null : targetPrice,
      targetUnits: status === "healthy" || status === "thin" ? null : targetUnits,
    };
  });

  const totalOrders =
    input.marketing.orders > 0
      ? input.marketing.orders
      : input.products.reduce((sum, p) => sum + p.unitsSold, 0);
  const conversionRatePct = pct(totalOrders, input.marketing.websiteVisitors);
  const leadConversionPct = pct(input.marketing.newCustomers, input.marketing.leads);
  const cac = input.marketing.newCustomers > 0 ? marketingSpend / input.marketing.newCustomers : null;
  const aov = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const mer = marketingSpend > 0 ? totalRevenue / marketingSpend : null;
  const firstOrderGrossProfit = aov * (grossMarginPct / 100);
  const revenuePerVisitor = input.marketing.websiteVisitors > 0 ? totalRevenue / input.marketing.websiteVisitors : null;
  const cacPaybackMonths = cac !== null && firstOrderGrossProfit > 0 ? cac / firstOrderGrossProfit : null;
  const paybackOnFirstOrder =
    cac !== null ? (firstOrderGrossProfit > 0 ? cac <= firstOrderGrossProfit : false) : null;

  const marketing = {
    spend: marketingSpend,
    pctOfRevenue: pct(marketingSpend, totalRevenue),
    visitors: input.marketing.websiteVisitors,
    leads: input.marketing.leads,
    newCustomers: input.marketing.newCustomers,
    returningCustomers: input.marketing.returningCustomers,
    orders: totalOrders,
    conversionRatePct,
    leadConversionPct,
    cac,
    aov,
    mer,
    roas: null,
    estimatedGrossProfitPerNewCustomer: aov > 0 ? firstOrderGrossProfit : null,
    paybackOnFirstOrder,
  };

  const activeProducts = products.filter((p) => !(p.unitsSold === 0 && p.revenue === 0));
  const profitableProducts = activeProducts.filter((p) => p.netProfit >= 0);
  const profitableRevenue = profitableProducts.reduce((sum, p) => sum + p.revenue, 0);
  const profitableRevenueSharePct = pct(profitableRevenue, totalRevenue);

  let score = 25;
  if (grossMarginPct >= 60) score += 15;
  else if (grossMarginPct >= 40) score += 12;
  else if (grossMarginPct >= 25) score += 8;
  else if (grossMarginPct > 0) score += 3;

  if (netMarginPct >= 12) score += 20;
  else if (netMarginPct >= 4) score += 15;
  else if (netMarginPct > 0) score += 8;

  if (freeCashFlow > 0) score += 15;
  else if (cashRunwayMonths !== null) {
    if (cashRunwayMonths >= 6) score += 15;
    else if (cashRunwayMonths >= 3) score += 10;
    else if (cashRunwayMonths >= 1) score += 5;
  }

  if (profitableRevenueSharePct >= 85) score += 12;
  else if (profitableRevenueSharePct >= 70) score += 8;
  else if (profitableRevenueSharePct >= 50) score += 4;

  if (marketingSpend === 0) score += 4;
  else if (mer !== null) {
    if (mer >= 5) score += 8;
    else if (mer >= 3) score += 5;
    else if (mer >= 1.5) score += 2;
  }

  if (revenueGrowthPct !== null) {
    if (revenueGrowthPct >= 10) score += 5;
    else if (revenueGrowthPct > 0) score += 3;
  }

  if (debtServiceCoverage !== null && debtServiceCoverage < 1) score -= 6;
  else if (interestCoverage !== null && interestCoverage < 1.5) score -= 4;

  score = Math.max(0, Math.min(100, Math.round(score)));
  const healthLabel = score >= 80 ? "Strong" : score >= 60 ? "Stable" : score >= 40 ? "At risk" : "Critical";

  return {
    currency: input.currency,
    totalRevenue,
    totalCogs,
    grossProfit,
    grossMarginPct,
    markupPct,
    overheadsTotal,
    operatingCosts,
    marketingSpend,
    depreciation,
    interest,
    totalFixedCosts,
    ebitda,
    ebitdaMarginPct,
    ebit,
    ebitMarginPct,
    interestCoverage,
    taxableProfit,
    tax,
    netProfit,
    netMarginPct,
    freeCashFlow,
    principalRepaid,
    monthlyCapex,
    otherMonthlyIncome,
    netWorkingCapital,
    ownerDrawings,
    ownerPayCoverage,
    revenueTarget,
    revenueTargetGap,
    revenueTargetGapPct,
    revenuePerVisitor,
    cacPaybackMonths,
    debtServiceCoverage,
    loanBalance: input.finance.loanBalance,
    monthlyLoanPayment: input.finance.monthlyLoanPayment,
    netDebt,
    breakEvenRevenue,
    breakEvenGap,
    cashBalance: input.cash.cashBalance,
    cashRunwayMonths,
    cashRunwayLabel,
    previousMonthRevenue,
    revenueGrowthPct,
    profitableProducts: profitableProducts.length,
    totalProducts: activeProducts.length,
    profitableRevenueSharePct,
    healthScore: score,
    healthLabel,
    products,
    marketing,
    totalOrders,
  };
}

/**
 * Non-blocking data-quality warnings. These do not stop the analysis; they tell
 * the user which inputs look inconsistent so the report is not trusted blindly.
 */
export function dataQualityWarnings(input: BusinessInput): string[] {
  const i = withInputDefaults(input);
  const m = computeMetrics(i);
  const warnings: string[] = [];
  const revenue = m.totalRevenue;
  if (i.goals.ownerDrawings > 0 && m.freeCashFlow < i.goals.ownerDrawings) {
    warnings.push(
      "Owner drawings exceed free cash flow. The owner is taking out more cash than the business generates.",
    );
  }
  if (i.goals.monthlyRevenueTarget > 0 && revenue > i.goals.monthlyRevenueTarget * 1.5) {
    warnings.push(
      "Revenue is far above the monthly target. Check that the target is still the right number.",
    );
  }
  if (i.goals.monthlyRevenueTarget > 0 && revenue > 0 && revenue < i.goals.monthlyRevenueTarget * 0.5) {
    warnings.push("Revenue is less than half of the monthly target. The gap is large.");
  }
  if (revenue > 0 && i.marketing.monthlySpend > revenue * 0.5) {
    warnings.push("Marketing spend is more than half of revenue. Check that this is sustainable.");
  }
  if (revenue > 0 && i.workingCapital.receivables > revenue * 2) {
    warnings.push("Receivables are more than two months of revenue. Cash collection may be slow.");
  }
  if (revenue > 0 && i.workingCapital.inventory > m.totalCogs * 6 && m.totalCogs > 0) {
    warnings.push("Inventory is more than six months of cost of goods. Stock may be slow-moving.");
  }
  if (i.finance.loanBalance > 0 && i.finance.annualInterestRatePct === 0) {
    warnings.push("A loan balance exists but the interest rate is 0%. Interest is understated.");
  }
  if (i.finance.annualInterestRatePct > 0 && i.finance.loanBalance === 0) {
    warnings.push("An interest rate is set but the loan balance is 0. The rate has no effect.");
  }
  if (i.finance.taxRatePct > 0 && m.taxableProfit <= 0) {
    warnings.push("A tax rate is set but profit before tax is zero or negative. No tax is due.");
  }
  if (i.cash.previousMonthRevenue > 0 && m.revenueGrowthPct !== null && m.revenueGrowthPct < -40) {
    warnings.push("Revenue fell more than 40% versus last month. Check the numbers or the cause.");
  }
  if (i.marketing.newCustomers > 0 && i.marketing.orders > 0 && i.marketing.newCustomers > i.marketing.orders) {
    warnings.push("New customers exceed total orders. These two numbers cannot both be right.");
  }
  if (
    i.marketing.returningCustomers > 0 &&
    i.marketing.orders > 0 &&
    i.marketing.newCustomers + i.marketing.returningCustomers > i.marketing.orders * 1.05
  ) {
    warnings.push("New plus returning customers exceed orders. Check the funnel counts.");
  }
  if (i.marketing.leads === 0 && i.marketing.newCustomers > 0) {
    warnings.push("New customers exist but leads are zero. Lead count is missing.");
  }
  if (i.marketing.websiteVisitors === 0 && i.marketing.leads > 0) {
    warnings.push("Leads exist but website visitors are zero. Traffic count is missing.");
  }
  for (const p of i.products) {
    if (p.unitsSold > 0 && p.unitPrice > 0 && p.unitCost > p.unitPrice) {
      warnings.push(`${p.name || "A product"} sells below its unit cost. It loses money on every sale.`);
    }
    if (p.unitsSold === 0 && p.unitPrice > 0) {
      warnings.push(`${p.name || "A product"} has a price but no units sold. Confirm it is active.`);
    }
  }
  if (i.finance.monthlyLoanPayment > 0 && i.finance.loanBalance === 0) {
    warnings.push("A loan repayment is recorded but the loan balance is 0.");
  }
  return warnings;
}
