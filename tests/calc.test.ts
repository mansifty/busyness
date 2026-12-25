import { describe, expect, test } from "bun:test";
import { computeMetrics, formatMoney, formatMultiple, formatPct } from "../shared/calc";
import { emptyInput, type BusinessInput } from "../shared/types";

function input(overrides: Partial<BusinessInput> = {}): BusinessInput {
  const base = emptyInput();
  return {
    ...base,
    products: [{ id: "p1", name: "Core offer", unitsSold: 100, unitPrice: 50, unitCost: 20 }],
    overheads: { payroll: 500, rent: 200, software: 100, other: 100 },
    marketing: {
      monthlySpend: 500,
      websiteVisitors: 10_000,
      leads: 500,
      newCustomers: 25,
      orders: 100,
      returningCustomers: 10,
    },
    cash: { cashBalance: 9_000, previousMonthRevenue: 4_000 },
    finance: {
      loanBalance: 12_000,
      annualInterestRatePct: 12,
      monthlyLoanPayment: 300,
      monthlyDepreciation: 100,
      taxRatePct: 25,
      monthlyCapex: 0,
      otherMonthlyIncome: 0,
    },
    ...overrides,
  };
}

describe("computeMetrics — income statement", () => {
  test("builds revenue, gross profit, EBITDA, EBIT, tax, and net profit", () => {
    const m = computeMetrics(input());
    expect(m.totalRevenue).toBe(5000);
    expect(m.totalCogs).toBe(2000);
    expect(m.grossProfit).toBe(3000);
    expect(m.grossMarginPct).toBe(60);
    expect(m.markupPct).toBe(150);
    expect(m.overheadsTotal).toBe(900);
    expect(m.operatingCosts).toBe(1400);
    expect(m.interest).toBe(120); // 12,000 × 12% / 12
    expect(m.ebitda).toBe(1600);
    expect(m.ebit).toBe(1500);
    expect(m.taxableProfit).toBe(1380);
    expect(m.tax).toBe(345);
    expect(m.netProfit).toBe(1035);
    expect(m.netMarginPct).toBeCloseTo(20.7, 5);
    expect(m.ebitdaMarginPct).toBe(32);
    expect(m.ebitMarginPct).toBe(30);
  });

  test("computes free cash flow after principal, depreciation, and capex", () => {
    const m = computeMetrics(input());
    expect(m.principalRepaid).toBe(180); // 300 payment − 120 interest
    expect(m.freeCashFlow).toBe(955); // 1035 + 100 − 180 − 0
    expect(m.freeCashFlow).toBe(
      m.netProfit + m.depreciation - m.principalRepaid - m.monthlyCapex,
    );
  });

  test("principal repaid never goes below zero when the payment is less than interest", () => {
    const base = input();
    const m = computeMetrics({
      ...base,
      finance: { ...base.finance, loanBalance: 120_000, annualInterestRatePct: 12, monthlyLoanPayment: 100 },
    });
    expect(m.interest).toBe(1200);
    expect(m.principalRepaid).toBe(0);
  });

  test("no tax on a loss", () => {
    const base = input();
    const m = computeMetrics({
      ...base,
      overheads: { payroll: 9000, rent: 0, software: 0, other: 0 },
      marketing: { ...base.marketing, monthlySpend: 0 },
    });
    expect(m.taxableProfit).toBeLessThan(0);
    expect(m.tax).toBe(0);
    expect(m.netProfit).toBe(m.taxableProfit);
  });

  test("no interest when there is no loan", () => {
    const base = input();
    const m = computeMetrics({
      ...base,
      finance: { ...base.finance, loanBalance: 0, monthlyLoanPayment: 0 },
    });
    expect(m.interest).toBe(0);
    expect(m.interestCoverage).toBeNull();
    expect(m.debtServiceCoverage).toBeNull();
    // 1600 EBITDA − 100 depreciation = 1500 taxable; tax 25% = 375; net profit = 1125.
    expect(m.netProfit).toBe(1125);
  });
});

describe("computeMetrics — products and break-even", () => {
  test("fully loaded product profit reconciles to company totals", () => {
    const base = input();
    const m = computeMetrics({
      ...base,
      products: [
        { id: "a", name: "A", unitsSold: 100, unitPrice: 50, unitCost: 20 },
        { id: "b", name: "B", unitsSold: 50, unitPrice: 40, unitCost: 25 },
      ],
    });
    const sum = (pick: (p: (typeof m.products)[number]) => number) =>
      m.products.reduce((total, p) => total + pick(p), 0);
    expect(m.totalRevenue).toBe(7000);
    expect(sum((p) => p.revenue)).toBeCloseTo(m.totalRevenue, 9);
    expect(sum((p) => p.allocatedOverhead)).toBeCloseTo(m.overheadsTotal, 9);
    expect(sum((p) => p.allocatedMarketing)).toBeCloseTo(m.marketingSpend, 9);
    expect(sum((p) => p.allocatedDepreciation)).toBeCloseTo(m.depreciation, 9);
    expect(sum((p) => p.allocatedInterest)).toBeCloseTo(m.interest, 9);
    expect(sum((p) => p.netProfit)).toBeCloseTo(m.taxableProfit, 9);
  });

  test("marks a product that sells below unit cost as gross-loss", () => {
    const base = input();
    const m = computeMetrics({
      ...base,
      products: [{ id: "x", name: "Loss leader", unitsSold: 10, unitPrice: 15, unitCost: 20 }],
    });
    const p = m.products[0];
    expect(p.unitProfit).toBe(-5);
    expect(p.maxLossPerUnit).toBe(5);
    expect(p.status).toBe("gross-loss");
    expect(p.targetPrice).not.toBeNull();
    expect(p.targetPrice as number).toBeGreaterThan(p.unitCost);
    expect(p.verdict).toContain("Loses");
  });

  test("marks a product with positive unit profit but heavy fixed costs as net-loss", () => {
    const base = input();
    const m = computeMetrics({
      ...base,
      products: [{ id: "y", name: "Thin", unitsSold: 10, unitPrice: 30, unitCost: 10 }],
      overheads: { payroll: 900, rent: 0, software: 0, other: 0 },
      marketing: { ...base.marketing, monthlySpend: 0 },
      finance: { ...base.finance, loanBalance: 0, monthlyLoanPayment: 0, monthlyDepreciation: 0, taxRatePct: 0 },
    });
    const p = m.products[0];
    expect(p.grossProfit).toBe(200);
    expect(p.allocatedOverhead).toBe(900);
    expect(p.netProfit).toBe(-700);
    expect(p.status).toBe("net-loss");
    expect(p.targetPrice as number).toBeGreaterThan(30);
    expect(p.breakEvenUnits).toBe(45); // ceil(900 / 20)
  });

  test("marks a healthy product and gives no target", () => {
    const m = computeMetrics(input());
    const p = m.products[0];
    expect(p.status).toBe("healthy");
    expect(p.targetPrice).toBeNull();
    expect(p.targetUnits).toBeNull();
    expect(p.netProfit).toBeCloseTo(m.taxableProfit, 9);
  });

  test("break-even revenue and gap use fixed costs and gross margin", () => {
    const m = computeMetrics(input());
    expect(m.totalFixedCosts).toBe(1620);
    expect(m.breakEvenRevenue).toBeCloseTo(2700, 9);
    expect(m.breakEvenGap).toBeCloseTo(2700 - 5000, 9);
  });

  test("break-even revenue is null when gross profit is zero or negative", () => {
    const base = input();
    const m = computeMetrics({
      ...base,
      products: [{ id: "z", name: "Break-even", unitsSold: 10, unitPrice: 20, unitCost: 20 }],
    });
    expect(m.grossProfit).toBe(0);
    expect(m.grossMarginPct).toBe(0);
    expect(m.breakEvenRevenue).toBeNull();
  });

  test("handles zero revenue without NaN or Infinity", () => {
    const base = input();
    const m = computeMetrics({
      ...base,
      products: [{ id: "n", name: "Nothing sold", unitsSold: 0, unitPrice: 0, unitCost: 0 }],
    });
    expect(m.totalRevenue).toBe(0);
    expect(Number.isFinite(m.grossMarginPct)).toBe(true);
    expect(m.markupPct).toBeNull();
    expect(Number.isFinite(m.netProfit)).toBe(true);
    expect(m.breakEvenRevenue).toBeNull();
    expect(m.products[0].status).toBe("thin");
    expect(m.healthScore).toBeGreaterThanOrEqual(0);
    expect(m.healthScore).toBeLessThanOrEqual(100);
  });
});

describe("computeMetrics — cash, coverage, and targets", () => {
  test("runway is cash divided by monthly cash burn", () => {
    const base = input();
    const m = computeMetrics({
      ...base,
      products: [{ id: "a", name: "A", unitsSold: 10, unitPrice: 10, unitCost: 5 }],
      overheads: { payroll: 500, rent: 0, software: 0, other: 0 },
      marketing: { ...base.marketing, monthlySpend: 0 },
      cash: { cashBalance: 3000, previousMonthRevenue: 0 },
      finance: { ...base.finance, loanBalance: 0, monthlyLoanPayment: 0, monthlyDepreciation: 0, taxRatePct: 0 },
    });
    expect(m.freeCashFlow).toBe(-450);
    expect(m.cashRunwayMonths).toBeCloseTo(3000 / 450, 9);
    expect(m.cashRunwayLabel).toBe(`${(3000 / 450).toFixed(1)} months`);
  });

  test("cash positive when free cash flow is positive", () => {
    const m = computeMetrics(input());
    expect(m.cashRunwayMonths).toBeNull();
    expect(m.cashRunwayLabel).toBe("Cash positive");
  });

  test("interest cover, DSCR, owner pay cover, and revenue target gap", () => {
    const base = input();
    const m = computeMetrics({ ...base, goals: { monthlyRevenueTarget: 6000, ownerDrawings: 500 } });
    expect(m.interestCoverage).toBeCloseTo(1500 / 120, 9);
    expect(m.debtServiceCoverage).toBeCloseTo((1600 - 345) / 300, 9);
    expect(m.ownerPayCoverage).toBeCloseTo(955 / 500, 9);
    expect(m.revenueTargetGap).toBe(1000);
    expect(m.revenueTargetGapPct).toBeCloseTo((1000 / 6000) * 100, 9);
  });

  test("growth, CAC, AOV, MER, and conversion rate", () => {
    const m = computeMetrics(input());
    expect(m.revenueGrowthPct).toBe(25); // 4000 → 5000
    expect(m.marketing.cac).toBe(20); // 500 / 25
    expect(m.totalOrders).toBe(100);
    expect(m.marketing.aov).toBe(50);
    expect(m.marketing.mer).toBe(10); // 5000 / 500
    expect(m.marketing.conversionRatePct).toBe(1); // 100 / 10,000
    expect(m.marketing.leadConversionPct).toBe(5); // 25 / 500
    expect(m.cacPaybackMonths).toBeCloseTo(20 / 30, 9); // first order gross profit = 50 × 60%
    expect(m.marketing.paybackOnFirstOrder).toBe(true);
  });

  test("health score stays in range and labels follow thresholds", () => {
    const strong = computeMetrics(input());
    expect(strong.healthScore).toBeGreaterThanOrEqual(0);
    expect(strong.healthScore).toBeLessThanOrEqual(100);
    expect(["Strong", "Stable", "At risk", "Critical"]).toContain(strong.healthLabel);

    const base = input();
    const weak = computeMetrics({
      ...base,
      products: [{ id: "w", name: "Weak", unitsSold: 10, unitPrice: 10, unitCost: 12 }],
      overheads: { payroll: 2000, rent: 500, software: 0, other: 0 },
      marketing: { monthlySpend: 1000, websiteVisitors: 1000, leads: 10, newCustomers: 1, orders: 10, returningCustomers: 0 },
      cash: { cashBalance: 500, previousMonthRevenue: 500 },
      finance: { loanBalance: 50_000, annualInterestRatePct: 18, monthlyLoanPayment: 1200, monthlyDepreciation: 100, taxRatePct: 25, monthlyCapex: 0, otherMonthlyIncome: 0 },
    });
    expect(weak.healthScore).toBeLessThan(strong.healthScore);
    expect(weak.healthScore).toBeGreaterThanOrEqual(0);
    expect(weak.healthScore).toBeLessThanOrEqual(100);
  });

  test("net debt and working capital", () => {
    const base = input();
    const m = computeMetrics({
      ...base,
      workingCapital: { inventory: 1000, receivables: 500, payables: 300 },
    });
    expect(m.netWorkingCapital).toBe(1200);
    expect(m.netDebt).toBe(3000); // 12,000 loan − 9,000 cash
  });
});

describe("formatters", () => {
  test("formatMoney handles compact, negative, and invalid input", () => {
    expect(formatMoney(1_500_000, "USD", true)).toBe("$1.50M");
    expect(formatMoney(12_000, "USD", true)).toBe("$12.0K");
    expect(formatMoney(1234.5, "USD")).toBe("$1,235");
    expect(formatMoney(-1234.5, "USD")).toBe("-$1,235");
    expect(formatMoney(Number.NaN, "USD")).toBe("$0");
  });

  test("formatPct and formatMultiple handle null and invalid values", () => {
    expect(formatPct(12.345)).toBe("12.3%");
    expect(formatPct(-4.2)).toBe("-4.2%");
    expect(formatPct(null)).toBe("—");
    expect(formatPct(Number.NaN)).toBe("—");
    expect(formatMultiple(2.5)).toBe("2.50x");
    expect(formatMultiple(null)).toBe("—");
    expect(formatMultiple(Number.POSITIVE_INFINITY)).toBe("—");
  });
});
